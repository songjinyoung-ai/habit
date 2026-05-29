// HabitQuest - Initial Dummy Data & Default Configs

window.DEFAULT_HABITS = [
    // 🌅 Morning Quests
    {
        id: "h_wakeup",
        title: "정해진 시간 일어나기",
        category: "morning",
        time: "07:00",
        desc: "알람 소리에 늑장 부리지 않고 벌떡 일어나기",
        points: 50,
        exp: 10,
        photoRequired: false
    },
    {
        id: "h_makebed",
        title: "침대 정리하기",
        category: "morning",
        time: "07:05",
        desc: "이불을 개고 침대 주변 깔끔히 정돈하기",
        points: 20,
        exp: 5,
        photoRequired: false
    },
    {
        id: "h_wash",
        title: "바로 씻기",
        category: "morning",
        time: "07:15",
        desc: "일어나자마자 욕실로 가서 양치 및 세수하기",
        points: 30,
        exp: 5,
        photoRequired: false
    },
    {
        id: "h_breakfast",
        title: "아침 식사하기",
        category: "morning",
        time: "07:30",
        desc: "거르지 않고 든든하게 아침 밥 먹기",
        points: 30,
        exp: 5,
        photoRequired: false
    },
    {
        id: "h_nophone",
        title: "아침 핸드폰 보지 않기",
        category: "morning",
        time: "07:35",
        desc: "등교 준비 중 유튜브나 웹툰, SNS 금지",
        points: 40,
        exp: 10,
        photoRequired: false
    },
    
    // 🏫 School & Study Quests
    {
        id: "h_leave_photo",
        title: "7시 35분 집에서 나가기",
        category: "study",
        time: "07:35",
        desc: "현관문 나가며 인증사진 촬영 필수",
        points: 100,
        exp: 20,
        photoRequired: true
    },
    {
        id: "h_school_time",
        title: "8시 전 학교 도착",
        category: "study",
        time: "08:00",
        desc: "지각하지 않고 여유롭게 교실 도착하기",
        points: 50,
        exp: 10,
        photoRequired: false
    },
    {
        id: "h_morning_note",
        title: "오전 자습 백지노트 작성",
        category: "study",
        time: "09:00",
        desc: "오전 자습 시간을 활용해 백지 복습노트 1편 완성",
        points: 80,
        exp: 15,
        photoRequired: false
    },
    {
        id: "h_study_hall_notes",
        title: "관독 - 백지노트 3셋트",
        category: "study",
        time: "18:00",
        desc: "관리형 독서실 자습 백지노트 3개 세트 작성 및 인증샷",
        points: 150,
        exp: 30,
        photoRequired: true
    },

    // 🌙 Evening Quests
    {
        id: "h_home_shower",
        title: "집 복귀 후 바로 샤워",
        category: "evening",
        time: "22:30",
        desc: "하교/귀가하자마자 옷 갈아입고 씻기",
        points: 40,
        exp: 10,
        photoRequired: false
    },
    {
        id: "h_room_clean",
        title: "취침 전 방 치우기",
        category: "evening",
        time: "23:50",
        desc: "책상 위 쓰레기 버리고 책가방 정돈하기",
        points: 30,
        exp: 5,
        photoRequired: false
    },
    {
        id: "h_sleep",
        title: "12시 전 취침",
        category: "evening",
        time: "24:00",
        desc: "핸드폰 내려놓고 밤 12시 전에 불 끄고 눕기",
        points: 60,
        exp: 15,
        photoRequired: false
    }
];

window.INITIAL_PROFILE = {
    name: "김민재",
    level: 3,
    exp: 280,
    maxExp: 600,
    points: 1250,
    streak: 5,
    streakHistory: 12, // Longest streak
    title: "성실한 열공러"
};

// Rewards database for the shop
window.DEFAULT_REWARDS = [
    {
        id: "r_pc_2hr",
        name: "주말 PC방 2시간 이용권",
        cost: 300,
        desc: "아빠가 쿨하게 결제해 주는 주말 PC방 요금"
    },
    {
        id: "r_chicken",
        name: "BBQ 황금올리브 치킨 쿠폰",
        cost: 1500,
        desc: "기프티콘으로 전송되는 야식 황올 치킨"
    },
    {
        id: "r_money_10k",
        name: "용돈 10,000원 추가 계좌이체",
        cost: 800,
        desc: "이번 주 성실 포인트로 바꾸는 현금 보너스"
    },
    {
        id: "r_sleep_late",
        name: "토요일 아침 늦잠 면제권 (10시까지)",
        cost: 200,
        desc: "토요일 오전에 깨우지 않고 푹 자게 두는 티켓"
    },
    {
        id: "r_skip_chores",
        name: "분리수거 1회 면제권",
        cost: 150,
        desc: "이번 주 분리수거 숙제에서 아빠가 대신 해줌"
    }
];

// Seed completion history for last 30 days to build heatmap calendar
// score ranges from 0 to 4 depending on ratio of tasks completed
window.generateDummyHistory = function() {
    const history = {};
    const today = new Date();
    
    for (let i = 30; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        
        // Random completion rates: weeknds have fewer completions, weekdays have more
        const dayOfWeek = d.getDay();
        let completionRatio = 0.8; // default high performance
        
        if (dayOfWeek === 0 || dayOfWeek === 6) {
            completionRatio = 0.4; // weekends slack off a bit
        } else if (i % 7 === 2) {
            completionRatio = 0.6; // random slightly slacking day
        }
        
        const completedIds = [];
        window.DEFAULT_HABITS.forEach(h => {
            if (Math.random() < completionRatio) {
                // If photo is required, let's assume it was approved in the history
                completedIds.push(h.id);
            }
        });
        
        // Calculate score (0 to 4 scale for heatmap visual)
        const percent = completedIds.length / window.DEFAULT_HABITS.length;
        let score = 0;
        if (percent > 0.85) score = 4;
        else if (percent > 0.6) score = 3;
        else if (percent > 0.35) score = 2;
        else if (percent > 0) score = 1;
        
        history[dateStr] = {
            completed: completedIds,
            score: score,
            totalEarned: completedIds.length * 30 // rough approximation
        };
    }
    return history;
};

// Initial approvals queue for the parent to review
window.INITIAL_APPROVALS = [
    {
        id: "app_1",
        date: new Date(Date.now() - 1000 * 60 * 35).toISOString(), // 35 minutes ago
        habitId: "h_leave_photo",
        habitTitle: "7시 35분 집에서 나가기",
        habitTime: "07:35",
        points: 100,
        exp: 20,
        imageUrl: "https://images.unsplash.com/photo-1507034589631-9433cc6bc453?w=500&auto=format&fit=crop&q=60", // Door
        status: "pending"
    },
    {
        id: "app_2",
        date: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(), // 4 hours ago
        habitId: "h_study_hall_notes",
        habitTitle: "관독 - 백지노트 3셋트",
        habitTime: "18:00",
        points: 150,
        exp: 30,
        imageUrl: "https://images.unsplash.com/photo-1453733190148-c44698c26588?w=500&auto=format&fit=crop&q=60", // Notebook
        status: "pending"
    }
];

window.INITIAL_NUDGES = [
    {
        id: "n_1",
        author: "매니저(아빠)",
        text: "민재야, 어제 백지노트 3개 정리가 아주 깔끔하더라! 오늘도 화이팅해서 치킨 쿠폰 가자! 🔥",
        date: new Date().toISOString()
    }
];

window.INITIAL_PURCHASES = [
    {
        id: "pur_1",
        rewardName: "주말 PC방 2시간 이용권",
        cost: 300,
        date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
        status: "approved"
    }
];
