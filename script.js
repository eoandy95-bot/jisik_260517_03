// 설정 정보 (API를 호출하기 위한 기본 주소와 코드들)
const CONFIG = {
    // 교육청 나이스 API 기본 주소
    baseUrl: "https://open.neis.go.kr/hub/mealServiceDietInfo",
    // 시도교육청코드 (C10: 부산광역시교육청)
    ofcdcCode: "C10",
    // 행정표준코드 (학교코드: 7150149)
    schulCode: "7150149"
};

// HTML에서 조작할 요소(Element)들을 가져옵니다.
const ui = {
    dateInput: document.getElementById('date-input'),
    mealCard: document.getElementById('meal-card'),
    mealDateTitle: document.getElementById('meal-date-title'),
    mealMenuList: document.getElementById('meal-menu-list'),
    loading: document.getElementById('loading'),
    errorMessage: document.getElementById('error-message'),
    emptyMessage: document.getElementById('empty-message')
};

/**
 * 날짜 형식을 API에 맞게 변환하는 함수
 * @param {string} dateString - 예: "2026-05-17"
 * @returns {string} - 예: "20260517"
 */
function formatApiDate(dateString) {
    // '-' 문자를 모두 찾아서 빈 문자열로 없애줍니다. (정규표현식 사용)
    return dateString.replace(/-/g, '');
}

/**
 * 화면에 보여줄 날짜 형식을 예쁘게 만드는 함수
 * @param {string} dateString - 예: "2026-05-17"
 * @returns {string} - 예: "2026년 05월 17일 급식"
 */
function formatDisplayDate(dateString) {
    const parts = dateString.split('-'); // ["2026", "05", "17"]
    return `${parts[0]}년 ${parts[1]}월 ${parts[2]}일 급식`;
}

/**
 * 모든 결과 화면(로딩, 카드, 에러)을 숨기는 함수 (초기화 목적)
 */
function hideAllStatus() {
    ui.loading.classList.add('hidden');
    ui.mealCard.classList.add('hidden');
    ui.errorMessage.classList.add('hidden');
    ui.emptyMessage.classList.add('hidden');
}

/**
 * NEIS API를 호출하여 급식 데이터를 가져오는 함수
 * async/await 를 사용하여 네트워크 요청이 끝날 때까지 기다립니다.
 * @param {string} targetDate - "YYYYMMDD" 형식의 날짜
 */
async function fetchMealData(targetDate) {
    // API 호출 주소 만들기
    const url = `${CONFIG.baseUrl}?ATPT_OFCDC_SC_CODE=${CONFIG.ofcdcCode}&SD_SCHUL_CODE=${CONFIG.schulCode}&MLSV_YMD=${targetDate}`;

    try {
        // 서버에 데이터 요청하기
        const response = await fetch(url);
        
        // 응답이 정상적이지 않으면 에러 발생시키기
        if (!response.ok) {
            throw new Error("네트워크 응답 에러");
        }

        // 응답받은 데이터를 문자열(Text) 형태로 가져오기 (XML 형식임)
        const textData = await response.text();
        
        // XML 데이터를 자바스크립트에서 다루기 쉽게 파싱(해석)하기
        parseAndDisplayXML(textData);

    } catch (error) {
        console.error("데이터 가져오기 실패:", error);
        // 에러가 나면 로딩을 숨기고 에러 메시지 보여주기
        hideAllStatus();
        ui.errorMessage.classList.remove('hidden');
    }
}

/**
 * XML 문자열을 해석해서 화면에 표시하는 함수
 * @param {string} xmlString - 서버에서 받은 XML 문자열
 */
function parseAndDisplayXML(xmlString) {
    // 1. DOMParser를 사용해 문자열을 XML 문서 객체로 변환
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlString, "text/xml");

    // 로딩 화면 숨기기
    hideAllStatus();

    // 2. <row> 태그 찾기 (데이터가 있으면 이 태그 안에 들어있음)
    const rowList = xmlDoc.getElementsByTagName("row");

    if (rowList.length > 0) {
        // 데이터가 있는 경우
        // 첫 번째 <row> 요소 안에서 <DDISH_NM> (요리명) 태그의 내용을 가져옴
        const dishNode = rowList[0].getElementsByTagName("DDISH_NM")[0];
        let dishContent = dishNode.textContent; // 예: "보리밥<br/>된장찌개<br/>김치..."

        // 가져온 내용에 포함된 알레르기 정보(예: 1.2.3.) 등을 지우고 싶다면 
        // 정규표현식을 사용할 수 있지만, 이번에는 단순히 <br/> 태그를 기준으로 나누기만 합니다.
        // 식재료 옆에 붙은 알레르기 유발 물질 번호(예: 닭갈비(1.2.5.6.15.))도 깔끔하게 지워볼게요.
        // 정규표현식: (괄호 안의 숫자와 점들)을 찾아서 없앱니다.
        dishContent = dishContent.replace(/\([0-9\.]+\)/g, '');

        // "<br/>" 텍스트를 기준으로 메뉴들을 분리하여 배열로 만듭니다.
        const menuArray = dishContent.split('<br/>');

        // 기존에 표시되던 메뉴 리스트 비우기
        ui.mealMenuList.innerHTML = '';

        // 배열에 담긴 메뉴들을 하나씩 순회하며 HTML 리스트(li) 태그로 만들어 넣기
        menuArray.forEach(menuItem => {
            // 양옆의 공백을 제거(trim)하고 값이 있을 때만 추가
            const trimmedMenu = menuItem.trim();
            if (trimmedMenu) {
                const li = document.createElement('li');
                li.textContent = trimmedMenu;
                ui.mealMenuList.appendChild(li);
            }
        });

        // 카드 화면 보여주기
        ui.mealCard.classList.remove('hidden');

    } else {
        // 데이터가 없는 경우 (<row> 태그가 없으면 급식이 없는 날임)
        ui.emptyMessage.classList.remove('hidden');
    }
}

/**
 * 날짜가 선택(변경)되었을 때 실행되는 이벤트 핸들러 함수
 */
function handleDateChange(event) {
    // 선택된 날짜 문자열 가져오기 (예: "2026-05-17")
    const selectedDateStr = event.target.value;

    if (!selectedDateStr) return; // 취소해서 빈 값인 경우 무시

    // 화면 타이틀 업데이트
    ui.mealDateTitle.textContent = formatDisplayDate(selectedDateStr);

    // 모든 상태 메시지 숨기고 로딩 화면 띄우기
    hideAllStatus();
    ui.loading.classList.remove('hidden');

    // API 형식에 맞게 날짜 변환 ("2026-05-17" -> "20260517")
    const apiDate = formatApiDate(selectedDateStr);

    // 데이터 가져오기 함수 호출
    fetchMealData(apiDate);
}

// 이벤트 리스너 등록: 사용자가 날짜 입력칸의 값을 바꿀 때마다 handleDateChange 함수가 실행되게 합니다.
ui.dateInput.addEventListener('change', handleDateChange);

// 앱 시작 시 오늘 날짜로 기본 설정 (선택사항)
// const today = new Date().toISOString().split('T')[0];
// ui.dateInput.value = today;
// handleDateChange({ target: { value: today } });
