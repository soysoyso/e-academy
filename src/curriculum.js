// Curriculum facts transcribed from the supplied PANGRAMON introduction slides.
// Grade bands are guidance for browsing, not placement criteria.
export const courses=[
 {title:'Kinder',audience:'예비초',grades:[0],stages:'단일 과정',copy:'영어 소리와 주제 말하기를 처음 만나는 과정',points:['영어 소리에 친해지기','주제에 관해 말하기','생각을 영어로 표현해 보기'],activities:['영어 소리와 표현을 듣고 따라 말합니다.','알파벳 암기를 넘어 주제에 관한 말을 나눕니다.','익숙한 내용을 자기 말로 표현하는 연습을 합니다.']},
 {title:'Seed',audience:'초등 1~2학년',grades:[1,2],stages:'S-01~S-02 · 약 6개월',copy:'파닉스를 익히고 기초 읽기를 시작하는 과정',points:['파닉스 소리 규칙','단모음에서 이중자음까지','기초 단어 읽기'],activities:['소리와 글자의 관계를 익힙니다.','단모음부터 이중자음까지 단계적으로 다룹니다.','배운 규칙으로 단어를 스스로 읽어 봅니다.']},
 {title:'Sprout',audience:'초등 1~3학년',grades:[1,2,3],stages:'P-01~P-10 · 약 2년 6개월',copy:'리딩과 스피킹을 함께 확장하는 과정',points:['리딩북 정독','문장 확장','읽은 내용을 말하기'],activities:['글을 읽고 내용을 이해합니다.','단어 나열에서 문장으로 표현을 넓힙니다.','읽은 내용을 입으로 설명하는 연습을 합니다.']},
 {title:'Branch',audience:'초등 4학년',grades:[4],stages:'B-01~B-04 · 약 1년',copy:'문법·독해·쓰기의 연결을 다지는 과정',points:['문법 구조화','직독직해','1~3문장 쓰기'],activities:['말로 익힌 표현의 문장 규칙을 정리합니다.','글의 구조를 파악하며 읽습니다.','생각을 짧고 정확한 문장으로 씁니다.']},
 {title:'Forest',audience:'초등 5~6학년',grades:[5,6],stages:'세부 과정은 상담 시 안내',copy:'중급 독해와 문단 쓰기로 이어지는 과정',points:['중급 구문 독해','문단 쓰기','중등 핵심 문법'],activities:['긴 문장을 구조에 맞춰 읽습니다.','한 문장 쓰기에서 문단 쓰기로 넓힙니다.','중등 학습에 필요한 문법을 정리합니다.']},
 {title:'Sky Castle',audience:'중등',grades:[7,8,9],stages:'세부 과정은 상담 시 안내',copy:'고난도 독해와 논리적 글쓰기를 준비하는 과정',points:['고난도 독해','논리적 글쓰기','서술형 답안 연습'],activities:['근거를 찾아 글의 논리를 따라갑니다.','생각을 짜임새 있게 글로 정리합니다.','서술형 문항에 맞춰 답을 구성해 봅니다.']}
];

export const gradeOptions=[['0','예비초'],['1','초등 1학년'],['2','초등 2학년'],['3','초등 3학년'],['4','초등 4학년'],['5','초등 5학년'],['6','초등 6학년'],['7','중등 1학년'],['8','중등 2학년'],['9','중등 3학년']];
export const defaultCourseForGrade=grade=>grade===0?'Kinder':grade<=2?'Seed':grade===3?'Sprout':grade===4?'Branch':grade<=6?'Forest':'Sky Castle';
