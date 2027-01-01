'use strict';

const sleepIds = ['sleepStart','sleepEnd','sleepSave','sleepDisable','sleepRead'];
let sleepReadSession;

function dailyControls() {
    const connected = !!gatt?.connected && !!cap;
    const supported = connected && firmware >= 0xb3;
    const available = supported && cap.present && cap.safe;
    for (const id of sleepIds) $(id).disabled = !available || busy;
    $('quoteClock').disabled = !supported || !cap.ready || cap.crc !== Font420Bundle.crc32 || busy;
    window.personalQuoteControls?.();
    if (!connected) $('sleepStatus').textContent = 'Kết nối đồng hồ để đọc hẹn giờ đã lưu.';
    else if (!supported) $('sleepStatus').textContent = 'Cập nhật phần mềm để dùng hẹn giờ ngủ.';
    else if (!cap.present || !cap.safe) $('sleepStatus').textContent = 'Chưa nhận được bộ nhớ để lưu hẹn giờ.';
    else if (sleepReadSession !== session && $('sleep')?.hidden === false && !busy && !pending) {
        sleepReadSession = session;
        readSleepIntoForm();
    } else if (siteOriginal($('sleepStatus')).startsWith('Kết nối') || siteOriginal($('sleepStatus')).startsWith('Cập nhật'))
        $('sleepStatus').textContent = 'Bấm Đọc hẹn giờ để xem thiết lập đang lưu.';
}

function sleepMinutes(id) {
    const match = /^(\d{2}):(\d{2})$/.exec($(id).value);
    if (!match || +match[1] > 23 || +match[2] > 59)
        throw Error('Nhập đủ giờ ngủ và giờ thức.');
    return +match[1] * 60 + +match[2];
}

function sleepTime(minutes) {
    return [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':');
}

async function readSleep() {
    const reply = await request(40);
    if (reply.length !== 9) throw Error('Phản hồi hẹn giờ chưa hợp lệ.');
    const word = value32(reply, 5);
    const start = word & 0x7fff, end = word >>> 16;
    if (start >= 1440 || end >= 1440 || ((word & 0x8000) && start === end))
        throw Error('Giờ đã lưu chưa hợp lệ.');
    return word;
}

function sleepInterval(start, end) {
    return sleepTime(start) + ' đến ' + sleepTime(end) + (end < start ? ' hôm sau' : '');
}

function showSleep(word) {
    const start = word & 0x7fff, end = word >>> 16;
    $('sleepStart').value = sleepTime(start);
    $('sleepEnd').value = sleepTime(end);
    $('sleepStatus').textContent = word & 0x8000
        ? 'Đang bật hằng ngày từ ' + sleepInterval(start, end) + '.'
        : 'Hẹn giờ ngủ đang tắt.';
}

function sleepAction(fn) {
    return action(async () => {
        try { await fn(); }
        catch (error) {
            if (gatt?.connected) $('sleepStatus').textContent = 'Chưa hoàn tất. ' + customerError(error);
            throw error;
        }
    });
}

function readSleepIntoForm() {
    return sleepAction(async () => {
        $('sleepStatus').textContent = 'Đang đọc hẹn giờ đã lưu…';
        showSleep(await readSleep());
    });
}

$('sleepRead').onclick = readSleepIntoForm;
document.querySelector('[data-section="sleep"]')?.addEventListener('click', dailyControls);

function saveSleep(enable) {
    return sleepAction(async () => {
        let previous, word;
        if (enable) {
            const start = sleepMinutes('sleepStart'), end = sleepMinutes('sleepEnd');
            if (start === end) throw Error('Giờ ngủ và giờ thức phải khác nhau.');
            if (!siteConfirm('Cho màn hình nghỉ hằng ngày từ ' + sleepInterval(start, end) +
                '? Đồng hồ giữ nguyên hình và tự cập nhật khi đến giờ thức.')) return;
            word = (end << 16) | 0x8000 | start;
        } else {
            if (!siteConfirm('Tắt hẹn giờ ngủ hằng ngày?')) return;
            previous = await readSleep();
            word = previous & ~0x8000;
        }
        previous ??= await readSleep();
        if (word !== previous) {
            $('sleepStatus').textContent = 'Đang lưu hẹn giờ vào đồng hồ…';
            await writeSavedObject(41, u32(word));
        }
        const saved = await readSleep();
        if (saved !== word) throw Error('Đồng hồ chưa xác nhận lịch mới.');
        showSleep(saved);
    });
}

$('sleepSave').onclick = () => saveSleep(true);
$('sleepDisable').onclick = () => saveSleep(false);

function packQuotes() {
    const english=[["Lost time is", "never found", "again."], ["Do not do to", "others what", "you dislike."], ["A long journey", "begins with", "one step."], ["Do not do", "wrong or speak", "falsely."], ["Do not call", "yourself a", "philosopher."], ["Live truly,", "and you will", "see truly."], ["We need the", "tonic of", "wildness."], ["Stars do not", "fear looking", "like fireflies."], ["Understanding", "is the key", "to progress."], ["As we delay,", "life hurries", "past."], ["Work is love", "made", "visible."], ["A true friend", "is a precious", "treasure."], ["Virtue is", "never alone."], ["Know others;", "understand", "yourself."], ["Do not be", "ashamed to", "accept help."], ["Do not boast", "of gifts not", "your own."], ["To be yourself,", "dare to be", "different."], ["Only the day", "we awaken", "truly dawns."], ["Birds dream of", "clouds; clouds,", "of birds."], ["Only time", "truly belongs", "to us."], ["Giving", "possessions is", "giving little."], ["Well done is", "better than", "well said."], ["Without", "foresight,", "trouble is near."], ["Mastering", "yourself is", "true strength."], ["What harms the", "hive harms the", "bee."], ["To improve,", "dare to seem", "foolish."], ["Only you can", "bring yourself", "peace."], ["Wealth is", "leaving many", "things alone."], ["Do not blame", "food for your", "full belly."], ["To be", "everywhere is", "to be nowhere."], ["Give of", "yourself to", "truly give."], ["No gain comes", "without", "effort."], ["Small impatience", "can ruin great", "plans."], ["Contentment", "is true", "wealth."], ["Do not live", "as if you", "had forever."], ["Be silent,", "or say what", "is needed."], ["My business", "is what I", "must do."], ["Give me truth,", "not wealth or", "fame."], ["We misread", "life, then", "call it false."], ["Stay close to", "those who make", "you better."], ["Beauty is", "eternity in", "a mirror."], ["Better to slip", "than speak", "carelessly."], ["A virtuous", "person", "speaks well."], ["Those who", "know do not", "boast."], ["Do each act", "as if it were", "your last."], ["Avoid making", "oaths if you", "can."], ["Do not", "underestimate", "the young."], ["Simplify,", "simplify."], ["Life is a gift;", "we receive by", "giving."], ["We suffer", "more in", "imagination."], ["Honesty", "stands above", "all else."], ["Smooth words", "seldom prove", "kindness."], ["A great tree", "starts as a", "tiny seed."], ["Stand", "upright, not", "propped up."], ["The sparrow", "pities the", "peacock's tail."], ["Learn how to", "feel joy."], ["Doing good to", "others helps", "yourself."], ["Learn", "tirelessly;", "teach patiently."], ["Do hard things", "while they are", "easy."], ["Anger hurts", "more than", "its cause."], ["Rest belongs", "to work, like", "lids to eyes."], ["Change your", "mind, not just", "your place."], ["Haste makes", "waste."], ["Seek harmony,", "not blind", "agreement."], ["Easy promises", "earn little", "trust."], ["Very little", "is needed for", "a happy life."], ["We do not choose", "the best; it", "finds us."], ["Be what you", "seem to be."], ["Seek the", "answer within", "yourself."], ["Great talents", "often mature", "late."], ["Look at the", "nature of", "each thing."], ["A waterfall", "sings as it", "finds freedom."], ["No good war,", "no bad", "peace."], ["Repay kindness", "kindly, wrong", "justly."], ["Know when to", "stop and", "stay safe."], ["Each beautiful", "thing is", "itself enough."], ["Error resists", "defeat; truth", "does not."], ["Self-love", "has no", "rival."], ["Value what is", "right, not", "just profit."], ["Contentment", "keeps disgrace", "away."], ["Look at the", "task before", "you."], ["Dust bears", "insults, then", "offers flowers."], ["Live with", "purpose: a human", "masterpiece."], ["Seeing the", "worthy, strive", "to match them."], ["The gentle", "overcomes", "the hard."], ["Roots are", "branches beneath", "the earth."], ["Do nothing", "you would", "need to hide."], ["Be slow to", "speak and", "quick to act."], ["Great things", "begin with", "small things."], ["We live in the", "world when we", "love it."], ["Who deceives", "you more than", "yourself?"], ["Kicking the", "earth raises", "only dust."], ["Wealth is", "enjoying,", "not owning."], ["Truth flows", "through streams", "of error."], ["Read much,", "but not too", "many books."], ["Light turns", "dark clouds", "into flowers."], ["Forewarned", "is", "forearmed."], ["Be honest", "with doctors", "and lawyers."], ["Many small", "things make", "something great."], ["Self-control", "is wiser than", "book learning."]];
    const catalogue = window.DailyQuoteCatalogue;
    if (!Array.isArray(catalogue) || catalogue.length !== 100) throw Error('Chưa mở được bộ 100 câu danh ngôn.');
    const data = new Uint8Array(catalogue.length * 128), encoder = new TextEncoder();
    for (const [i, quote] of catalogue.entries()) {
        const [first = '', second = '', third = ''] = quote.lines;
        const record = encoder.encode([first, second, third, quote.author, ''].join('\0').normalize('NFC'));
        if (!first || !quote.author || quote.lines.length > 3 || record.length > 128)
            throw Error('Câu danh ngôn số ' + (i + 1) + ' chưa vừa bố cục.');
        data.set(record, i * 128);
        if(firmware>=241){
            const lines=english[i];
            const en=encoder.encode([lines[0],lines[1]||'',lines[2]||'','',''].join('\0'));
            if(record.length>82||en.length>45)throw Error('Câu danh ngôn quá dài.');
            data.set(en,i*128+82);
            data[i*128+127]=42;
        }
    }
    return data;
}

async function ensureQuotes() {
    const data = packQuotes();
    const checksum = crc32(data);
    const installed = async () => {
        const reply = await request(48);
        return reply.length === 10 && reply[9] === 1 && value32(reply, 5) === checksum;
    };
    if (!await installed()) {
        status('Đang cài danh ngôn. Giữ kết nối đến khi hoàn tất.');
        let last = 0;
        await writeSavedObject(49, data, (sent, total) => {
            const percent = Math.floor(sent * 100 / total);
            if (percent - last >= 10) { last = percent; status('Đang cài danh ngôn · ' + percent + '%'); }
        });
        if (!await installed()) throw Error('Đồng hồ chưa xác nhận bộ danh ngôn.');
    }
}
async function openQuoteClock(){
    await ensureQuotes();
    await sync(13);
    status('Đã mở Đồng hồ danh ngôn. Câu mới hiển thị mỗi ngày.');
}
$('quoteClock').onclick = () => action(openQuoteClock);

dailyControls();
