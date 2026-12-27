export const assetUrl = (path: string): string =>
  `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;

export interface OriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LookbookPhoto {
  id: string;
  indexLabel: string;
  src: string;
  title: string;
  subtitle: string;
  chapter: string;
  location: string;
  aspect: 'portrait' | 'landscape' | 'tall';
  width: number;
  height: number;
  objectPosition?: string;
  moodBg: string;
  moodGlow: string;
}

export interface DepthScene {
  id: 'diploma' | 'satin';
  label: string;
  caption: string;
  cutoutSrc: string;
  bgSrc: string;
  aspect: number; // width / height
}

export interface WishEntry {
  id: string;
  name: string;
  relation: string;
  message: string;
  date: string;
}

export const SUBJECT_INFO = {
  fullName: 'Tạ Phương Anh',
  shortName: 'Phương Anh',
  edition: "L'Édition 2026",
  universityVi: 'Trường Đại học Cần Thơ',
  universityEn: 'Can Tho University · CTU',
  coordinates: "10°01'47\"N · 105°46'14\"E",
  majorVi: 'Quản trị Kinh doanh',
  majorEn: 'Business Administration',
  cohort: 'Khóa 48 · K48',
  years: '2022 — 2026',
  facts: [
    { label: 'Trường', value: 'Đại học Cần Thơ', meta: 'CTU' },
    { label: 'Ngành', value: 'Quản trị Kinh doanh', meta: 'BA' },
    { label: 'Khóa', value: 'Khóa 48', meta: 'K48' },
    { label: 'Niên khóa', value: '2022–2026', meta: '4 năm' },
  ],
};

export const HERO_ASSETS = {
  cutout: assetUrl('assets/cutouts/hero-regalia-cutout.png'),
  full: assetUrl('assets/photos/01-hero-regalia.webp'),
};

export const DEPTH_SCENES: DepthScene[] = [
  {
    id: 'diploma',
    label: 'Khung I · Bằng Tốt Nghiệp',
    caption: 'Khoảnh khắc ôm trọn tấm bằng đỏ thắm — dấu mốc khép lại bốn năm thanh xuân rực rỡ.',
    cutoutSrc: assetUrl('assets/cutouts/diploma-cutout.png'),
    bgSrc: assetUrl('assets/cutouts/diploma-bg-clean.webp'),
    aspect: 3892 / 5839,
  },
  {
    id: 'satin',
    label: 'Khung II · Sắc Lụa Champagne',
    caption: 'Nắng chiều Cần Thơ vương trên tà váy satin và dải băng thêu tên Tạ Phương Anh.',
    cutoutSrc: assetUrl('assets/cutouts/satin-turn-cutout.png'),
    bgSrc: assetUrl('assets/cutouts/satin-turn-bg-clean.webp'),
    aspect: 4000 / 6000,
  },
];

export const LOOKBOOK_PHOTOS: LookbookPhoto[] = [
  {
    id: '02-sunlit-sky',
    indexLabel: '01',
    src: assetUrl('assets/photos/02-sunlit-sky.webp'),
    title: 'Khoảng trời nắng gió',
    subtitle: 'Ánh nắng xuyên tán cây trên sân trường, soi rõ từng đường chỉ thêu vàng và nụ cười rạng rỡ.',
    chapter: 'Chương I · Khởi nguyên',
    location: 'Khu II · Đại học Cần Thơ',
    aspect: 'portrait',
    width: 1067,
    height: 1600,
    objectPosition: '50% 18%',
    moodBg: '#F7EFE1',
    moodGlow: 'rgba(214, 168, 68, 0.22)',
  },
  {
    id: '03-playful-portrait',
    indexLabel: '02',
    src: assetUrl('assets/photos/03-playful-portrait.webp'),
    title: 'Nét tinh nghịch',
    subtitle: 'Một thoáng hồn nhiên giữa buổi chụp lễ phục — giữ lại trọn vẹn sự duyên dáng rất riêng.',
    chapter: 'Chương I · Khởi nguyên',
    location: 'Sân tòa nhà hiện đại',
    aspect: 'portrait',
    width: 1067,
    height: 1600,
    objectPosition: '50% 22%',
    moodBg: '#F5ECE7',
    moodGlow: 'rgba(186, 118, 112, 0.18)',
  },
  {
    id: '05-campus-facade',
    indexLabel: '03',
    src: assetUrl('assets/photos/05-campus-facade.webp'),
    title: 'Kiến trúc & Lụa ngà',
    subtitle: 'Những mảng kính và bê tông xám làm nền dịu nhẹ để tà váy champagne và sắc đỏ trở nên nổi bật.',
    chapter: 'Chương II · Kiến trúc',
    location: 'Khối giảng đường mới',
    aspect: 'tall',
    width: 1067,
    height: 1600,
    objectPosition: '50% 20%',
    moodBg: '#EEEBE6',
    moodGlow: 'rgba(148, 144, 138, 0.18)',
  },
  {
    id: '07-gown-closeup',
    indexLabel: '04',
    src: assetUrl('assets/photos/07-gown-closeup.webp'),
    title: 'Ánh nhìn ngày lễ',
    subtitle: 'Sắc đen trang trọng của lễ phục đối lập với nét dịu dàng ấm áp bên khung cửa thép.',
    chapter: 'Chương II · Kiến trúc',
    location: 'Hành lang nhà điều hành',
    aspect: 'portrait',
    width: 1067,
    height: 1600,
    objectPosition: '50% 24%',
    moodBg: '#EFEAE6',
    moodGlow: 'rgba(126, 25, 41, 0.14)',
  },
  {
    id: '08-ctu-admin-walk',
    indexLabel: '05',
    src: assetUrl('assets/photos/08-ctu-admin-walk.webp'),
    title: 'Nhà Điều Hành CTU',
    subtitle: 'Khoảnh khắc băng qua lối đi quen thuộc phía trước biểu tượng trường Đại học Cần Thơ.',
    chapter: 'Chương III · Thanh xuân',
    location: 'Nhà Điều Hành · CTU',
    aspect: 'landscape',
    width: 1920,
    height: 1280,
    objectPosition: '50% 35%',
    moodBg: '#ECEEE8',
    moodGlow: 'rgba(122, 148, 118, 0.18)',
  },
  {
    id: '09-tree-avenue',
    indexLabel: '06',
    src: assetUrl('assets/photos/09-tree-avenue.webp'),
    title: 'Hàng cây xanh',
    subtitle: 'Tà áo tung nhẹ theo bước chân giữa con đường rợp bóng cây mà bốn năm qua vẫn đi mỗi sáng.',
    chapter: 'Chương III · Thanh xuân',
    location: 'Đường nội bộ Khu II',
    aspect: 'landscape',
    width: 1920,
    height: 1280,
    objectPosition: '50% 28%',
    moodBg: '#E8EEE5',
    moodGlow: 'rgba(104, 142, 98, 0.20)',
  },
  {
    id: '10-stone-colonnade',
    indexLabel: '07',
    src: assetUrl('assets/photos/10-stone-colonnade.webp'),
    title: 'Hàng cột đá',
    subtitle: 'Một bố cục tĩnh lặng mang hơi hướng tạp chí — nơi thời gian dường như chậm lại đôi nhịp.',
    chapter: 'Chương IV · Lắng đọng',
    location: 'Cột đá giảng đường',
    aspect: 'landscape',
    width: 1920,
    height: 1280,
    objectPosition: '70% 24%',
    moodBg: '#EAE8E4',
    moodGlow: 'rgba(138, 132, 124, 0.20)',
  },
  {
    id: '11-stone-ledge',
    indexLabel: '08',
    src: assetUrl('assets/photos/11-stone-ledge.webp'),
    title: 'Dải băng đỏ 2026',
    subtitle: 'Ánh mắt hướng về phía trước cùng con số 2026 thêu nổi trên nền nhung đỏ thẫm.',
    chapter: 'Chương IV · Lắng đọng',
    location: 'Ban công đá',
    aspect: 'portrait',
    width: 1067,
    height: 1600,
    objectPosition: '50% 22%',
    moodBg: '#F4EAE9',
    moodGlow: 'rgba(126, 25, 41, 0.18)',
  },
  {
    id: '12-soap-bubbles',
    indexLabel: '09',
    src: assetUrl('assets/photos/12-soap-bubbles.webp'),
    title: 'Bong bóng xà phòng',
    subtitle: 'Những quả bong bóng ánh xà cừ lơ lửng giữa sân cỏ xanh — như những ước mơ vừa cất cánh.',
    chapter: 'Chương IV · Lắng đọng',
    location: 'Thảm cỏ trung tâm',
    aspect: 'landscape',
    width: 1920,
    height: 1280,
    objectPosition: '42% 24%',
    moodBg: '#ECEFF0',
    moodGlow: 'rgba(146, 174, 186, 0.22)',
  },
  {
    id: '15-white-terrace',
    indexLabel: '10',
    src: assetUrl('assets/photos/15-white-terrace.webp'),
    title: 'Bậc thềm trắng',
    subtitle: 'Từng bậc đá mở ra chương tiếp theo — tự tin, bản lĩnh và tràn đầy ánh sáng.',
    chapter: 'Chương V · Mở lối',
    location: 'Bậc thềm trắng · CTU',
    aspect: 'tall',
    width: 1067,
    height: 1600,
    objectPosition: '50% 18%',
    moodBg: '#F3F1EC',
    moodGlow: 'rgba(196, 151, 59, 0.18)',
  },
];

export const FINALE_ASSETS = {
  rainPhoto: assetUrl('assets/photos/16-rain-cap-finale.webp'),
  closingSmile: assetUrl('assets/photos/17-closing-smile.webp'),
};

export const INITIAL_WISHES: WishEntry[] = [
  {
    id: 'w-1',
    name: 'Gia đình nhỏ',
    relation: 'Gia đình',
    message:
      'Chúc mừng con khép lại bốn năm đại học thật tự hào. Mong con luôn rạng rỡ và vững vàng trên chặng đường mới.',
    date: 'Tháng 12, 2026',
  },
  {
    id: 'w-2',
    name: 'Hội bạn thân K48',
    relation: 'Bạn học CTU',
    message:
      'Cảm ơn Phương Anh đã luôn là nguồn năng lượng ấm áp của cả nhóm suốt bốn năm ở Cần Thơ. Chúc bạn bay thật cao!',
    date: 'Tháng 12, 2026',
  },
  {
    id: 'w-3',
    name: 'CLB Quản trị Kinh doanh',
    relation: 'Đồng đội',
    message:
      'Chúc Tân Cử nhân Quản trị Kinh doanh luôn bản lĩnh, giữ trọn đam mê và gặt hái thật nhiều thành công rực rỡ.',
    date: 'Tháng 12, 2026',
  },
  {
    id: 'w-4',
    name: 'Một người luôn dõi theo',
    relation: 'Người thương',
    message:
      'Mưa chiều Cần Thơ làm khoảnh khắc tung mũ thêm trọn vẹn. Mong hành trình mới của bạn luôn dịu dàng và an yên.',
    date: 'Tháng 12, 2026',
  },
];

export const RELATION_OPTIONS = ['Gia đình', 'Bạn học CTU', 'Đồng đội', 'Người thương'] as const;
