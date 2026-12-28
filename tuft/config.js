'use strict';
/* ===== 이불속공방 터프팅 체험 설정 (임시값) =====
   가격, 크기, 실 색은 여기만 고치면 체험 화면과 주문 안내에 같이 바뀌어요. */
const CONFIG = {
  price: {
    mirror: 69000,       // 터프팅 거울 기본 가격
    frame: 79000,        // 터프팅 액자 기본 가격
    extraColor: 3000,    // 4번째, 5번째 실 색마다
    punch: 5000          // 펀치니들 포인트
  },
  baseColors: 3,         // 기본 가격에 들어 있는 실 색 수
  maxColors: 5,          // 고를 수 있는 실 색 최대 수
  products: {
    mirror: {
      name: '터프팅 거울',
      about: '지름 30cm 원형 거울. 터프팅이 거울을 덮고, 가운데를 오려 거울이 보여요',
      glass: 30,         // 거울 지름(cm). 터프팅 바깥 둘레도 이 원에 맞춤
      rim: 3,            // 거울 둘레에 꼭 남아야 하는 터프팅 폭(cm)
      holeMin: 10,       // 보일 거울(오려 낼 구멍) 최소 지름(cm)
      holeMax: 24,       // 최대 지름(cm) = 30 - 3 - 3
      holeStart: 18,     // 처음 보여 줄 지름(cm)
      wobble: 1.5,       // 손으로 오릴 때 점선에서 벗어나도 되는 폭(cm)
      board: 30          // 작업판 한 변 칸 수(1칸 = 1cm)
    },
    frame: {
      name: '터프팅 액자',
      about: '30cm 정사각 소나무색 원목 액자',
      size: 30,
      wood: '#d6ad76',
      board: 30
    }
  },
  // 재고 있는 실 12색 (번호는 작업 지시서에 그대로 적혀요)
  yarns: [
    { no: '01', name: '흰색', hex: '#f6f3ea' },
    { no: '02', name: '크림', hex: '#efe0bd' },
    { no: '03', name: '베이지', hex: '#d5bd97' },
    { no: '04', name: '갈색', hex: '#8a5a3b' },
    { no: '05', name: '검정', hex: '#2d2a28' },
    { no: '06', name: '회색', hex: '#a4a19c' },
    { no: '07', name: '분홍', hex: '#f1b5c4' },
    { no: '08', name: '빨강', hex: '#d1443e' },
    { no: '09', name: '노랑', hex: '#f3cd4a' },
    { no: '10', name: '연두', hex: '#a7cd69' },
    { no: '11', name: '하늘', hex: '#9dc9e7' },
    { no: '12', name: '남색', hex: '#2f3e72' }
  ]
};
