// e-StatのアプリケーションID（提出時は xxx に変更する）
const appId = "xxx";
const apiUrl = "https://api.e-stat.go.jp/rest/3.0/app/json/getStatsData";

const inputPage = document.getElementById("inputPage");
const resultPage = document.getElementById("resultPage");
const judge = document.getElementById("judge");
const retry = document.getElementById("retry");
const error = document.getElementById("error");
const whiteScreen = document.getElementById("whiteScreen");
const resultImage = document.getElementById("resultImage");

// ランク画像を先に読み込み、画面の切り替えを滑らかにする
const ranks = ["sss", "ss", "s", "a", "b", "c", "d", "e", "f", "g"];
for (let i = 0; i < ranks.length; i++) {
    const image = new Image();
    image.src = "img/" + ranks[i] + ".png";
}

// 年齢を年収統計の5歳刻みのコードに変換する
function incomeAgeCode(age) {
    if (age <= 24) { return "03"; }
    else if (age <= 29) { return "04"; }
    else if (age <= 34) { return "05"; }
    else if (age <= 39) { return "06"; }
    else if (age <= 44) { return "07"; }
    else if (age <= 49) { return "08"; }
    else if (age <= 54) { return "09"; }
    else if (age <= 59) { return "10"; }
    else if (age <= 64) { return "11"; }
    else if (age <= 69) { return "12"; }
    else { return "13"; } // 70歳以上は同じ統計区分
}

// 金融資産統計の年齢コードに変換する
function assetAgeCode(age) {
    if (age <= 29) { return "101"; }
    else if (age <= 34) { return "102"; }
    else if (age <= 39) { return "103"; }
    else if (age <= 44) { return "104"; }
    else if (age <= 49) { return "105"; }
    else if (age <= 54) { return "106"; }
    else if (age <= 59) { return "107"; }
    else if (age <= 64) { return "108"; }
    else if (age <= 69) { return "109"; }
    else if (age <= 74) { return "110"; }
    else if (age <= 79) { return "111"; }
    else if (age <= 84) { return "112"; }
    else { return "113"; } // 85歳以上
}

// 年収の倍率を35点満点で評価する（基準480万円）
function incomeScore(ratio) {
    if (ratio >= 2000 / 480) { return 35; }
    else if (ratio >= 1800 / 480) { return 32; }
    else if (ratio >= 1500 / 480) { return 30; }
    else if (ratio >= 1200 / 480) { return 28; }
    else if (ratio >= 1000 / 480) { return 26; }
    else if (ratio >= 800 / 480) { return 24; }
    else if (ratio >= 600 / 480) { return 22; }
    else if (ratio >= 400 / 480) { return 19; }
    else if (ratio >= 300 / 480) { return 17; }
    else if (ratio >= 200 / 480) { return 10; }
    else if (ratio >= 100 / 480) { return 5; }
    else { return 0; }
}

// 金融資産の倍率を35点満点で評価する（基準1040万円）
function assetScore(ratio) {
    if (ratio >= 5000 / 1040) { return 35; }
    else if (ratio >= 4000 / 1040) { return 33; }
    else if (ratio >= 3000 / 1040) { return 30; }
    else if (ratio >= 2000 / 1040) { return 27; }
    else if (ratio >= 1500 / 1040) { return 24; }
    else if (ratio >= 1000 / 1040) { return 22; }
    else if (ratio >= 700 / 1040) { return 20; }
    else if (ratio >= 500 / 1040) { return 17; }
    else if (ratio >= 300 / 1040) { return 14; }
    else if (ratio >= 200 / 1040) { return 10; }
    else if (ratio >= 100 / 1040) { return 5; }
    else { return 0; }
}

// 婚姻状況の得点を決める
function marriageScore(age, marriage) {
    if (marriage === "married") { return 13; }
    else if (age <= 24) { return 13; }
    else if (age <= 29) { return 11; }
    else if (age <= 34) { return 8; }
    else if (age <= 39) { return 5; }
    else if (age <= 44) { return 3; }
    else { return 0; }
}

// 合計得点から表示する背景画像のランクを決める
function getRank(total) {
    if (total >= 91) { return "sss"; }
    else if (total >= 81) { return "ss"; }
    else if (total >= 71) { return "s"; }
    else if (total >= 61) { return "a"; }
    else if (total >= 51) { return "b"; }
    else if (total >= 41) { return "c"; }
    else if (total >= 31) { return "d"; }
    else if (total >= 21) { return "e"; }
    else if (total >= 11) { return "f"; }
    else { return "g"; }
}

// APIから返った数字を確認する。欠損値（- や X）は使わない
function readNumber(value) {
    if (value === "" || value === undefined || value === null) {
        return NaN;
    }
    return Number(value);
}

// 鑑定するボタンを押したときの処理
// formのsubmitを使うため、Enterでも鑑定できる
document.getElementById("statusForm").addEventListener("submit", async function (event) {
    event.preventDefault(); // ページが再読み込みされるのを防ぐ
    if (judge.disabled) { return; }

    // 入力内容と選択されたラジオボタンを取得する
    const ageText = document.getElementById("age").value;
    const incomeText = document.getElementById("income").value;
    const assetsText = document.getElementById("assets").value;
    const gender = document.querySelector('input[name="gender"]:checked');
    const investment = document.querySelector('input[name="investment"]:checked');
    const education = document.querySelector('input[name="education"]:checked');
    const marriage = document.querySelector('input[name="marriage"]:checked');

    // 空欄と0は区別する。0万円でも鑑定できる
    if (ageText === "" || incomeText === "" || assetsText === "" ||
        gender === null || investment === null || education === null || marriage === null) {
        error.textContent = "全項目を入力してください。";
        return;
    }

    const age = Number(ageText);
    const income = Number(incomeText);
    const assets = Number(assetsText);

    // 年齢は20〜100歳の整数に限定する
    if (age < 20 || age > 100 || !Number.isInteger(age)) {
        error.textContent = "20〜100歳で入力してください。";
        return;
    }
    if (income < 0 || assets < 0) {
        error.textContent = "0万円以上で入力してください。";
        return;
    }

    // APIで使う男女のコードは統計表ごとに異なる
    let incomeGender;
    let assetGender;
    if (gender.value === "male") {
        incomeGender = "02";
        assetGender = "1";
    } else {
        incomeGender = "03";
        assetGender = "2";
    }

    // 年収API：2023年、全産業、企業規模計、学歴計、民営＋公営
    // 40は月額の現金給与、44は年間賞与（単位は千円）
    const incomeUrl = apiUrl + "?appId=" + appId +
        "&statsDataId=0003425893&cdTab=40,44" +
        "&cdCat01=01&cdCat02=01&cdCat03=" + incomeGender +
        "&cdCat04=" + incomeAgeCode(age) +
        "&cdCat05=01&cdCat06=01&cdTime=2023000000";

    // 金融資産API：2024年、単身世帯、全世帯区分、金融資産残高
    const assetUrl = apiUrl + "?appId=" + appId +
        "&statsDataId=0004056078&cdTab=04-2024&cdCat01=2" +
        "&cdCat02=0&cdCat03=" + assetGender +
        "&cdCat04=21&cdCat05=" + assetAgeCode(age) +
        "&cdArea=00000&cdTime=2024000000";

    // 通信中は連打を防ぐ。失敗時は画面にエラーを出さず再試行可能にする
    judge.disabled = true;
    let success = false;
    try {
        const incomeResponse = await fetch(incomeUrl);
        const incomeJson = await incomeResponse.json();
        const incomeData = incomeJson.GET_STATS_DATA;

        if (incomeData.RESULT.STATUS !== 0) { return; }

        // 給与と賞与の2件を、表章事項コードで見分ける
        const incomeValues = incomeData.STATISTICAL_DATA.DATA_INF.VALUE;
        let monthlyPay = NaN;
        let annualBonus = NaN;
        for (let i = 0; i < incomeValues.length; i++) {
            if (incomeValues[i]["@tab"] === "40") {
                monthlyPay = readNumber(incomeValues[i]["$"]);
            } else if (incomeValues[i]["@tab"] === "44") {
                annualBonus = readNumber(incomeValues[i]["$"]);
            }
        }

        // 月給×12＋年間賞与。千円から万円へ変換する
        const averageIncome = (monthlyPay * 12 + annualBonus) / 10;

        const assetResponse = await fetch(assetUrl);
        const assetJson = await assetResponse.json();
        const assetData = assetJson.GET_STATS_DATA;
        if (assetData.RESULT.STATUS !== 0) { return; }

        // 金融資産は1件なのでVALUEはオブジェクトになる
        let assetValue = assetData.STATISTICAL_DATA.DATA_INF.VALUE;
        if (Array.isArray(assetValue)) { assetValue = assetValue[0]; }
        const averageAssets = readNumber(assetValue["$"]) / 10;

        // 平均額が取得できなければ結果へ進まない
        if (!Number.isFinite(averageIncome) || averageIncome <= 0 ||
            !Number.isFinite(averageAssets) || averageAssets <= 0) { return; }

        // 平均額に対する倍率を計算して得点を決める
        if (gender.value === "male") {
            console.log("男性・" + age + "歳");
        } else {
            console.log("女性・" + age + "歳");
        }
        console.log("平均年収：" + averageIncome + "万円");
        console.log("平均金融資産：" + averageAssets + "万円");
        const incomePoint = incomeScore(income / averageIncome);
        const assetPoint = assetScore(assets / averageAssets);
        let investmentPoint = 0;
        if (investment.value === "yes") { investmentPoint = 7; }
        const educationPoint = Number(education.value);
        const marriagePoint = marriageScore(age, marriage.value);

        // 基本配点100点にボーナスを加える
        let total = incomePoint + assetPoint + investmentPoint + educationPoint + marriagePoint;
        // 年収による特別ボーナス
        if (income >= 2000) {
            total = total + 7;
        } else if (income >= 1500) {
            total = total + 5;
        } else if (income >= 1000) {
            total = total + 3;
        }

        // 金融資産による特別ボーナス
        if (assets >= 4000) {
            total = total + 7;
        } else if (assets >= 2500) {
            total = total + 5;
        } else if (assets >= 1500) {
            total = total + 3;
        }
        if (total > 100) { total = 100; }
        const rank = getRank(total);

        // 鑑定に成功したらエラー表示を初期化し、結果画面へ移動
        error.textContent = "";
        success = true;
        showResult(rank, incomePoint, assetPoint, investmentPoint, educationPoint, marriagePoint);
    } catch (e) {
        // API取得失敗時は入力画面のまま。画面にエラーは表示しない
        console.log(e);
    } finally {
        if (!success) { judge.disabled = false; }
    }
});

// 得点を表示せず、ゲージの長さだけを変える
function showResult(rank, incomePoint, assetPoint, investmentPoint, educationPoint, marriagePoint) {
    judge.disabled = true;
    retry.disabled = true;
    resultImage.src = "img/" + rank + ".png";
    resultImage.alt = rank.toUpperCase() + "ランクの鑑定結果";

    // 1秒かけて白くする
    whiteScreen.style.pointerEvents = "auto";
    whiteScreen.style.transition = "opacity 1s";
    whiteScreen.style.opacity = "1";

    setTimeout(function () {
        inputPage.hidden = true;
        resultPage.hidden = false;
        // 白い画面から0.3秒で結果を表示する
        whiteScreen.style.transition = "opacity 0.3s";
        whiteScreen.style.opacity = "0";

        setTimeout(function () {
            whiteScreen.style.pointerEvents = "none";
            // 各項目の満点に対する割合。ボーナスはゲージに加えない
            document.getElementById("incomeBar").style.width = incomePoint / 35 * 100 + "%";
            document.getElementById("assetsBar").style.width = assetPoint / 35 * 100 + "%";
            document.getElementById("investmentBar").style.width = investmentPoint / 7 * 100 + "%";
            document.getElementById("educationBar").style.width = educationPoint / 10 * 100 + "%";
            document.getElementById("marriageBar").style.width = marriagePoint / 13 * 100 + "%";

            setTimeout(function () {
                retry.disabled = false;
            }, 1000);
        }, 300);
    }, 1000);
}

// 再鑑定：入力画面を0.3秒で表示する。フォームは消さないので入力値が残る
retry.addEventListener("click", function () {
    resultPage.hidden = true;
    inputPage.hidden = false;
    inputPage.style.transition = "none";
    inputPage.style.opacity = "0";
    // 次の描画で透明度を変えることでフェードを開始する
    setTimeout(function () {
        inputPage.style.transition = "opacity 0.3s";
        inputPage.style.opacity = "1";
    }, 20);

    // 次回の鑑定に備えて全ゲージを空にする
    document.getElementById("incomeBar").style.width = "0%";
    document.getElementById("assetsBar").style.width = "0%";
    document.getElementById("investmentBar").style.width = "0%";
    document.getElementById("educationBar").style.width = "0%";
    document.getElementById("marriageBar").style.width = "0%";
    judge.disabled = false;
});
