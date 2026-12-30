// Danh sách 16 chương kỷ niệm (55 ảnh) với lời kể trau chuốt từ các mô tả trong assets/photos/

export const ANNIVERSARY_CONFIG = {
  title: '2 Năm Bên Nhau',
  subtitle: 'Hành Trình Pixel Ludo • 16 Chương Ký Ức',
  coupleTag: 'Anh ❤️ Em',
  introLine:
    'Hai năm trôi qua thật nhanh với biết bao khoảnh khắc dịu dàng — từ những ngày sum vầy đầu năm đến lúc tiễn em sang Ý. Cùng lật mở 16 chương ký ức của tụi mình nhé ♥',
  winLetterTitle: 'Chúc Mừng Kỷ Niệm 2 Năm Yêu Nhau!',
  winLetterBody:
    'Hai năm bên nhau là những tháng ngày đầy ắp kỷ niệm không quên: từ Tết sum vầy, những mùa cưới rộn ràng, các buổi triển lãm, vở ballet Cinderella, chuyến ga Ba Son tung đồng xu, tiếng đàn ở triển lãm hoa, đến phút tiễn em tại Tân Sơn Nhất và hành trình yêu xa Việt Nam – Italia. Dù khoảng cách có xa đến đâu, hai trái tim vẫn luôn chung một nhịp. Chúc tụi mình luôn bình an và sớm ngày sum vầy!'
};

export const DEFAULT_MEMORIES = [
  {
    id: 'M_1',
    index: 1,
    date: 'Tất niên 2025 – Tân niên 2026',
    title: 'Tất Niên & Tân Niên Sum Vầy',
    caption:
      'Cùng gia đình và bạn bè của em khép lại năm cũ 2025 thật ấm áp, mở ra năm mới 2026 rộn ràng tiếng cười và bình yên.',
    sceneTheme: 'tet',
    color: '#FF4D6D',
    photos: [
      { filename: 'TatNien_NamMoi_1.JPG' },
      { filename: 'TatNien_NamMoi_2.JPG' },
      { filename: 'TatNien_NamMoi_3.JPG' },
      { filename: 'TatNien_NamMoi_4.JPG' },
      { filename: 'TatNien_NamMoi_4_1.JPG' },
      { filename: 'TatNien_NamMoi_5.JPG' },
      { filename: 'TatNien_NamMoi_6.JPG' }
    ]
  },
  {
    id: 'M_2',
    index: 2,
    date: '03/2025 – 04/2026',
    title: 'Những Mùa Cưới Cùng Bé Yêu',
    caption:
      'Tay trong tay đi dự những ngày vui của người thân thương — ngắm hạnh phúc của mọi người và thầm mong tụi mình cũng mãi bền lâu như thế.',
    sceneTheme: 'wedding',
    color: '#FF6B8B',
    photos: [
      { filename: 'Wedding_1.jpg', note: 'Cuối 03/2025 • Đám cưới bạn cũ của em' },
      { filename: 'Wedding_2.JPG', note: '07/02/2026 • Đám cưới cô giáo ở Cần Thơ' },
      { filename: 'Wedding_4.jpeg', note: '04/04/2026 • Đám cưới Toàn và Thục' }
    ]
  },
  {
    id: 'M_3',
    index: 3,
    date: '21/03/2026',
    title: 'Ngọt Ngào Tặng Bông Hoa Của Anh',
    caption: 'Một chút ngọt ngào nho nhỏ dành riêng cho bông hoa xinh đẹp nhất trong lòng anh.',
    sceneTheme: 'flowers',
    color: '#FF8FA3',
    photos: [
      { filename: '21_Mar_2026.JPG' },
      { filename: '21_Mar_2026_2.JPG' }
    ]
  },
  {
    id: 'M_4',
    index: 4,
    date: '03/05/2026',
    title: 'Thôi Nôi Bơ & Đám Cưới Anh Hai',
    caption:
      'Một ngày tháng Năm ngập tràn niềm vui: chúc mừng thôi nôi bé Bơ và chung vui ngày trọng đại của anh hai em.',
    sceneTheme: 'wedding',
    color: '#F59E0B',
    photos: [
      { filename: 'Wedding_2_03_May_2026_2.JPG' },
      { filename: 'Wedding_3_03_May_2026_1.JPG' },
      { filename: 'Wedding_3_03_May_2026_3.JPG' },
      { filename: 'Wedding_3_03_May_2026_4.JPG' },
      { filename: 'Wedding_3_03_May_2026_5.JPG' },
      { filename: 'Wedding_3_03_May_2026_6.JPG' },
      { filename: 'Wedding_3_03_May_2026_7.JPG' }
    ]
  },
  {
    id: 'M_5',
    index: 5,
    date: '09/05/2026',
    title: 'Triển Lãm Nam Sử Họa Kiếng & Đồ Chơi',
    caption:
      'Cùng nhau ghé thăm triển lãm Nam Sử Họa Kiếng để hiểu thêm về trang phục, lịch sử dân tộc, rồi lại thích thú dạo quanh triển lãm đồ chơi.',
    sceneTheme: 'museum',
    color: '#E76F51',
    photos: [
      { filename: '09_May_2026_1.JPG' },
      { filename: '09_May_2026_2.JPG' },
      { filename: '09_May_2026_3.JPG' },
      { filename: '09_May_2026_4.JPG' }
    ]
  },
  {
    id: 'M_6',
    index: 6,
    date: '31/05/2026',
    title: 'Đêm Ballet Cổ Tích Cinderella',
    caption:
      'Lần thứ hai cùng em đi xem ballet, nhưng là lần đầu đắm chìm trong giai điệu và vũ điệu cổ tích của vở kịch Cinderella.',
    sceneTheme: 'ballet',
    color: '#B5179E',
    photos: [
      { filename: '31_May_2026_1.JPG' },
      { filename: '31_May_2026_2.JPG' },
      { filename: '31_May_2026_3.JPG' }
    ]
  },
  {
    id: 'M_7',
    index: 7,
    date: '13/06/2026',
    title: 'Triển Lãm Bộ Công An & Nghệ Thuật SUN',
    caption:
      'Một ngày cuối tuần dạo qua cả triển lãm của Bộ Công An lẫn không gian nghệ thuật của SUN — đi đâu cùng em cũng thật mới mẻ.',
    sceneTheme: 'museum',
    color: '#3A86FF',
    photos: [
      { filename: '13_Jun_2026.JPG' },
      { filename: '13_Jun_2026_2.JPG' },
      { filename: '13_Jun_2026_3.JPG' },
      { filename: '13_Jun_2026_4.JPG' }
    ]
  },
  {
    id: 'M_8',
    index: 8,
    date: '20/06/2026',
    title: 'Triển Lãm Tranh Trầm Tích',
    caption:
      'Chuyến ghé thăm triển lãm tranh trầm tích đầy ngẫu hứng, nhưng lại trở thành một buổi chiều dịu dàng và đáng nhớ biết bao.',
    sceneTheme: 'museum',
    color: '#2A9D8F',
    photos: [
      { filename: '20_Jun_2026_1.JPG' },
      { filename: '20_Jun_2026_2.JPG' }
    ]
  },
  {
    id: 'M_9',
    index: 9,
    date: '04/07/2026',
    title: 'Lễ Hội Tại Đường Sách',
    caption:
      'Dạo bước giữa những gian hàng rộn ràng tại lễ hội Đường Sách — lưu giữ thêm một mảnh ghép bình yên của tháng Bảy.',
    sceneTheme: 'roadtrip',
    color: '#52B788',
    photos: [
      { filename: '04_July_2026.JPG' },
      { filename: '04_July_2026_2.JPG' }
    ]
  },
  {
    id: 'M_10',
    index: 10,
    date: '03/08/2026',
    title: 'Chuyến Đi Ga Ba Son Từ Đồng Xu',
    caption:
      'Một chuyến đi hoàn toàn ngẫu hứng đến ga Ba Son chỉ bằng cú tung đồng xu — đôi khi chẳng cần lên kế hoạch, chỉ cần đi cùng nhau là đủ vui.',
    sceneTheme: 'metro',
    color: '#4EA8DE',
    photos: [
      { filename: '03_Aug_2026_1.JPG' },
      { filename: '03_Aug_2026_2.JPG' },
      { filename: '03_Aug_2026_3.JPG' },
      { filename: '03_Aug_2026_4.JPG' }
    ]
  },
  {
    id: 'M_11',
    index: 11,
    date: '21/08/2026',
    title: 'Buổi Hẹn Tại Okko',
    caption:
      'Một buổi hẹn hò nhẹ nhàng tại Okko — ngồi lại thật lâu để tâm sự đủ điều cùng Annie và lưu giữ những nụ cười thật tự nhiên.',
    sceneTheme: 'cafe',
    color: '#F77F00',
    photos: [
      { filename: '21_Aug_2026_1.jpg' },
      { filename: '21_Aug_2026_2.jpg' },
      { filename: '21_Aug_2026_3.jpg' },
      { filename: '21_Aug_2026_4.jpg' },
      { filename: '21_Aug_2026_5.jpg' }
    ]
  },
  {
    id: 'M_12',
    index: 12,
    date: '30/08/2026 • Quốc Khánh',
    title: 'Kỳ Nghỉ Lễ Quốc Khánh Việt Nam',
    caption:
      'Những khoảnh khắc vui nhộn, rộn ràng bên bạn bè của em trong kỳ nghỉ lễ ngày Quốc Khánh Việt Nam.',
    sceneTheme: 'fireworks',
    color: '#FF9F1C',
    photos: [
      { filename: '30_Aug_2026.jpg' }
    ]
  },
  {
    id: 'M_13',
    index: 13,
    date: '05/09/2026',
    title: 'Quán Cà Phê Ngắm Sông',
    caption:
      'Ngồi bên nhau ở tiệm cà phê ngắm dòng sông trôi lững lờ — chỉ còn tròn một tháng nữa là em chuẩn bị cho hành trình phương xa.',
    sceneTheme: 'cafe',
    color: '#4895EF',
    photos: [
      { filename: '05_Sep_2026_1.jpg' },
      { filename: '05_Sep_2026_2.jpg' }
    ]
  },
  {
    id: 'M_14',
    index: 14,
    date: '20/09/2026',
    title: 'Triển Lãm Hoa & Tiếng Đàn Của Em',
    caption:
      'Giữa không gian ngập tràn sắc hoa, được lắng nghe tiếng đàn siêu hay và đầy cảm xúc của em — khoảnh khắc khiến anh nhớ mãi không quên.',
    sceneTheme: 'flowers',
    color: '#F72585',
    photos: [
      { filename: '20_Sep_2026_1.jpg' },
      { filename: '20_Sep_2026_2.jpg' },
      { filename: '20_Sep_2026_3.jpg' },
      { filename: '20_Sep_2026_4.jpg' },
      { filename: '20_Sep_2026_5.jpg' }
    ]
  },
  {
    id: 'M_15',
    index: 15,
    date: '05/10/2026',
    title: 'Sân Bay Tân Sơn Nhất • Ngày Tiễn Em',
    caption:
      'Bức ảnh kỷ niệm tại sân bay Tân Sơn Nhất trước giờ em lên đường sang Ý du học — vừa tự hào, vừa lưu luyến chẳng muốn rời.',
    sceneTheme: 'airport',
    color: '#7209B7',
    photos: [
      { filename: '05_Oct_2026.JPEG' }
    ]
  },
  {
    id: 'M_16',
    index: 16,
    date: 'Tháng 12/2026',
    title: 'Yêu Xa Việt Nam – Italia',
    caption:
      'Một chút ngẫu hứng đáng yêu giữa những ngày yêu xa Việt Nam – Italia. Dù lệch múi giờ và cách nửa vòng Trái Đất, hai trái tim vẫn luôn hướng về nhau.',
    sceneTheme: 'dalat',
    color: '#FF4D6D',
    photos: [
      { filename: 'Dec_2026.jpg' },
      { filename: 'Dec_2026_2.jpg' },
      { filename: 'Dec_2026_3.jpg' }
    ]
  }
];
