/* Same-document adapter: no iframe Bluetooth permission or second transport. */
(() => {
  'use strict';
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  let lastError = '';
  window.addEventListener('dh-engine-log', event => {
    if (/lỗi|thất bại|failed|cancelled|hủy|chưa hỗ trợ/i.test(event.detail)) lastError = event.detail;
  });
  function snapshot() {
    const connected = !!gattServer?.connected && !!bleDevice?.gatt?.connected;
    const profile = window.VNTrial?.resourceProfile() || 0;
    return {
      connected, reconnectAvailable: !!bleDevice?.gatt,
      supported: connected && !!profile && !!epdCharacteristic,
      id: bleDevice?.id || '', name: bleDevice?.name || 'Chưa kết nối',
      profile, firmware: nrf52FirmwareVersion,
      panel: profile === 33 ? '2.13 inch' : profile === 41 ? '2.9 inch' : 'Chưa nhận diện',
      mode: nrf52DisplayMode
    };
  }
  function requireDevice(expected) {
    const value = snapshot();
    if (!value.connected) throw Error('Đồng hồ đã ngắt kết nối.');
    if (!value.supported) throw Error('Chưa tìm thấy bộ cài phù hợp. Hãy kết nối lại hoặc liên hệ nơi bán.');
    if (expected && value.id !== expected) throw Error('Thiết bị đã thay đổi. Hãy chạy lại từ đầu.');
    return value;
  }
  async function finishConnection(expected) {
    if (expected && bleDevice !== expected) throw Error('Thiết bị đã thay đổi. Hãy kết nối lại.');
    if (!snapshot().connected) {
      // The legacy error handler resets its references but can leave radio connected.
      if (bleDevice?.gatt?.connected) bleDevice.gatt.disconnect();
      throw Error(lastError || 'Chưa kết nối được đồng hồ. Bạn có thể bấm kết nối lại.');
    }
    const device = bleDevice, start = Date.now();
    while (!snapshot().supported && Date.now() - start < 5000) {
      if (bleDevice !== device || !device.gatt.connected) throw Error('Mất kết nối khi nhận diện đồng hồ.');
      await sleep(100);
    }
    return requireDevice();
  }
  window.DHQuickDevice = {
    snapshot,
    async connect() {
      lastError = '';
      if (!navigator.bluetooth?.requestDevice) throw Error('Hãy mở công cụ bằng Chrome hoặc Edge có Bluetooth.');
      if (!snapshot().connected) {
        document.getElementById('ble-scan-filter').value = 'nrf';
        await preConnect();
      }
      return finishConnection();
    },
    async reconnect() {
      lastError = '';
      const device = bleDevice;
      if (!device?.gatt) throw Error('Hãy bấm Kết nối và chọn đồng hồ trước.');
      if (window.VNTransport?.busy()) throw Error('Đang cài tài nguyên. Chờ hoàn tất hoặc dừng trước khi kết nối lại.');
      await reConnect();
      return finishConnection(device);
    },
    async install(onProgress, expected, onTime) {
      const device = requireDevice(expected);
      const fw = typeof nrf52ReportedFirmwareVersion === 'undefined' ? 0 : nrf52ReportedFirmwareVersion;
      const silent = onTime && ((device.profile === 33 && [520,521,524,525,528,529,532,533,540,541,545,549,553,556,560,561,564,565,568,569,570,571,574,575,596].includes(fw)) ||
                                 (device.profile === 41 && [522,523,526,527,530,531,534,535,539,542,543,547,551,555,558,562,563,566,567,572,573,576,577,597].includes(fw)));
      let weekStatus = '';
      async function setMonday() {
        requireDevice(device.id);
        if (deviceProtocol !== PROTOCOL_NRF52 || !nrf52WeekStartModelSupported()) {
          weekStatus = 'Bỏ qua ngày đầu tuần: chưa xác định được hỗ trợ.';
        } else if (nrf52WeekStartConfirmed === 1) {
          weekStatus = 'Đồng hồ đã dùng Thứ Hai đầu tuần.';
        } else {
          const ack = nrf52WeekStartAckSupported();
          const ok = await sendNrf52WeekStart(true, null, true);
          requireDevice(device.id);
          weekStatus = ok ? (ack ? 'Đã lưu Thứ Hai đầu tuần.' : 'Đã gửi Thứ Hai đầu tuần, không có xác nhận lưu.')
                          : 'Chưa xác nhận được Thứ Hai đầu tuần. Hãy kiểm tra lại lịch.';
          if (ok && !ack) await sleep(400);
        }
        addLog(weekStatus);
        requireDevice(device.id);
      }
      const result = await window.DHResourceSetup(onProgress, silent ? async () => {
        await setMonday();
        requireDevice(expected);
        onTime();
        const now = new Date(), offset = -now.getTimezoneOffset();
        if (offset % 60) throw Error('Đồng hồ chỉ hỗ trợ múi giờ nguyên giờ.');
        if (window.countdownOperationBusy) throw Error('Đang cài đếm ngược. Chưa gửi giờ.');
        const ts = Math.floor(now.getTime() / 1000);
        // Mode 255 sets the RTC without changing face or starting a redraw.
        await sendCommand(new Uint8Array([NRF52_CMD_SET_TIME, ts >>> 24, ts >>> 16, ts >>> 8, ts, offset / 60, 255]));
        requireDevice(expected);
        return {sent:true, at:now.toISOString(), timezone:offset};
      } : null);
      requireDevice(expected);
      // Older firmware and resource-only installs have no pre-activation callback.
      if (result?.verified && !weekStatus) await setMonday();
      return {...result, weekStatus};
    },
    async sync(expected) {
      const device = requireDevice(expected);
      if (new Date().getTimezoneOffset() % 60 !== 0) throw Error('Đồng hồ chỉ hỗ trợ múi giờ nguyên giờ. Chưa gửi ngày giờ.');
      return window.VNTransport.run(async () => {
        const ready = await window.VNTransport.probeBasic();
        if (!ready[7] || ready[8]) throw Error('Hãy cài tài nguyên hoàn tất trước khi đồng bộ giờ.');
        requireDevice(device.id);
        if (window.countdownOperationBusy) throw Error('Đang cài đếm ngược. Chưa gửi ngày giờ.');
        await setTime({skipWeekStart: true});
        // SET_TIME can start a redraw. A flash probe here is not RTC readback
        // and a missing probe reply would force the transport to disconnect.
        return {sent: true, at: new Date().toISOString(), timezone: -new Date().getTimezoneOffset()};
      });
    },
    async nextFace(expected,mode) {
      requireDevice(expected);
      if ((mode!==1 && mode!==2) || deviceProtocol!==PROTOCOL_NRF52 || window.VNTransport?.busy() ||
          window.EpdDfuBusy?.() || window.countdownOperationBusy || clockImageUploadBusy)
        throw Error('Hãy chờ thao tác hiện tại hoàn tất rồi thử lại.');
      if (new Date().getTimezoneOffset()%60) throw Error('Đồng hồ chỉ hỗ trợ múi giờ nguyên giờ.');
      await sendNrf52Mode(mode,{skipWeekStart:true});
      requireDevice(expected);
    },
    async disconnect(expected) {
      const device = bleDevice;
      if (expected && device?.id !== expected) throw Error('Thiết bị đã thay đổi; không ngắt thiết bị khác.');
      if (device?.gatt?.connected) device.gatt.disconnect();
      const start = Date.now();
      while (device?.gatt?.connected && Date.now() - start < 3000) await sleep(50);
      if (device?.gatt?.connected) throw Error('Chưa ngắt được kết nối Bluetooth.');
    },
    cancel() {
      window.VNTransport?.cancel();
      if (bleDevice?.gatt?.connected) bleDevice.gatt.disconnect();
    }
  };
})();
