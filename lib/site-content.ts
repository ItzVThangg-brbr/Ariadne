// Toàn bộ chữ của trang chủ nằm ở đây để dễ sửa. Chỗ nào còn thiếu thông tin thật thì ghi rõ "TODO(điền)".

export const PROJECT = {
  name: "ARIADNE",
  teamCode: "TC168",
  // TODO(điền): xác nhận cách viết chính xác của tên đội (hiện ghi theo tin nhắn, chưa chắc có hậu tố "_pots").
  teamName: "NSHMxHSRL_pots",
  // Dấu cách không ngắt dòng (U+00A0) để cụm "phi xâm lấn" không bị tách giữa hai dòng.
  tagline: "Hệ thống robot khảo sát phi xâm lấn, kết hợp AI và nền tảng dữ liệu số",
  description:
    "ARIADNE là hệ thống robot khảo sát kết hợp AI và nền tảng dữ liệu số, hướng đến các nhà khảo cổ, học sinh và cộng đồng yêu thích lịch sử. Dự án giúp ghi nhận, nhận diện và lưu trữ hình ảnh di tích, hỗ trợ bảo tồn di sản và giúp mọi người tiếp cận, tìm hiểu các giá trị khảo cổ một cách trực quan, dễ dàng hơn.",
};

/** Nghiên cứu / tài liệu tham khảo hiển thị trong cửa sổ chi tiết. */
export interface Research {
  title: string;
  /** Tác giả, năm, nguồn (tạp chí, sách, đường dẫn). */
  source: string;
  url?: string;
  /** Loại nguồn, hiện thành nhãn nhỏ để người đọc biết độ tin cậy. */
  kind?: "paper" | "report" | "charter" | "museum" | "news" | "web";
}

/**
 * Nội dung chi tiết có cấu trúc trong cửa sổ mở ra từ thẻ (xem components/home/expand-card.tsx).
 * Trong mọi chuỗi, bọc chữ bằng **hai dấu sao** để tô sáng từ khóa, ví dụ "răng **Homo erectus**".
 */
export interface DetailContent {
  /** Câu chốt nổi bật ở đầu: người đọc chỉ đọc câu này cũng nắm được ý chính. */
  keyPoint?: string;
  /** Các dữ kiện then chốt, hiện thành lưới thẻ (label nhỏ, value to, note giải thích). */
  facts?: { label: string; value: string; note?: string }[];
  /** Các mốc thời gian, theo thứ tự cũ đến mới. */
  timeline?: { when: string; text: string }[];
  /** Các phần có tiêu đề; mỗi phần có thể có đoạn văn và/hoặc gạch đầu dòng. */
  sections?: { title: string; paragraphs?: string[]; bullets?: string[] }[];
  /** Hộp nhấn mạnh: "example" ví dụ thực tế, "solution" cách ARIADNE giải quyết, "caution" điều cần lưu ý. */
  callouts?: { tone: "example" | "solution" | "caution"; title: string; text: string }[];
}

/**
 * Ảnh nền toàn trang (thử nghiệm). TẮT/BẬT NHANH: đổi `enabled` thành false/true, lưu file là xong (không cần sửa gì khác).
 * Khi bật: ảnh phủ kín nền, có một lớp màu kem phủ lên để chữ vẫn dễ đọc.
 * - `wash`: độ phủ của lớp màu kem, 0 (thấy rõ ảnh nhất) đến 1 (không thấy ảnh). Khoảng 0.6 đến 0.85 thì chữ đọc tốt.
 * - `image`: tệp trong public/ (đổi ảnh khác thì thay đường dẫn này).
 */
export const SITE_BACKGROUND = {
  enabled: false,
  image: "/images/misc/bg-cave.jpg",
  wash: 0.72,
};

export const ORGS = {
  hsrl: {
    name: "Hung STEM Robotics Lab",
    short: "HSRL",
    logo: "/images/logos/logo-hsrl.png",
    // TODO(điền): thay bằng đoạn giới thiệu chính thức của trung tâm; thêm số năm hoạt động, số liệu thành tích cụ thể
    // và tên các trường đối tác khi có thông tin thật (hiện chỉ ghi chung, không có con số).
    intro:
      "Hung STEM Robotics Lab là lab STEM và robotics với nhiều năm kinh nghiệm đào tạo, cùng nhiều thành tích tại các cuộc thi robotics. HSRL là đối tác đào tạo robotics của nhiều trường học, trong đó có Trường Ngôi Sao Hoàng Mai. Với đội, HSRL đồng hành trong suốt dự án: hướng dẫn kỹ thuật, tạo điều kiện chế tạo và thử nghiệm robot để ý tưởng của học sinh trở thành sản phẩm chạy được.",
    highlights: [
      "Nhiều năm kinh nghiệm đào tạo",
      "Nhiều thành tích tại các cuộc thi robotics , STEM",
      "Đối tác đào tạo robotics của nhiều trường",
    ],
  },
  school: {
    name: "Trường Tiểu học, THCS và THPT Ngôi Sao Hoàng Mai",
    short: "Ngôi Sao Hoàng Mai",
    logo: "/images/logos/logo-nshm.png",
    // TODO(điền): ảnh trường (bỏ file vào public/images/misc/).
    photo: "/images/misc/nshm-school.jpg",
    // Đội đồng ý dùng đúng thông tin công khai trên web/báo chí. Nếu sau này có đoạn giới thiệu chính thức hoặc năm thành lập
    // của cơ sở Hoàng Mai thì thay vào đây.
    intro:
      "Trường Tiểu học, THCS và THPT Ngôi Sao Hoàng Mai là môi trường học tập của các thành viên trong đội. Trường có hơn 200 phòng học và một tòa nhà trải nghiệm gồm 32 phòng chức năng cho các môn như STEM, Robotics. Chương trình dựa trên Chương trình GDPT 2018, kết hợp chương trình riêng theo 5 triết lý Đức - Trí - Thể - Nhân - Hòa.",
    philosophy: "Đức - Trí - Thể - Nhân - Hòa",
    // Biểu tượng: bỏ file SVG (hoặc PNG nền trong suốt) vào public/images/values/ với đúng tên file ở "icon".
    values: [
      {
        title: "Đạo đức",
        sub: "Vững vàng",
        icon: "/images/values/duc.svg",
        text: "Giáo dục tính trung thực, lòng nhân ái, lối sống vị tha, biết quan tâm, yêu thương, lòng biết ơn, tri ân và giúp đỡ người khác.",
      },
      {
        title: "Trí tuệ",
        sub: "Khai mở",
        icon: "/images/values/tri.svg",
        text: "Nuôi dưỡng niềm đam mê học tập và khám phá; phát triển năng lực giải quyết vấn đề, tư duy phản biện, hệ thống, sáng tạo và linh hoạt.",
      },
      {
        title: "Thể chất",
        sub: "Dẻo dai",
        icon: "/images/values/the.svg",
        text: "Rèn luyện thói quen sống lành mạnh, dinh dưỡng hợp lý, thể dục thể thao; tạo môi trường an toàn và vệ sinh; chăm sóc sức khỏe thể chất và tinh thần.",
      },
      {
        title: "Nhân cách",
        sub: "Trưởng thành",
        icon: "/images/values/nhan.svg",
        text: "Xây dựng lẽ sống; rèn luyện nghị lực, bản lĩnh, trách nhiệm, phong thái tự tin; kiến tạo môi trường coi trọng tính nhân văn và sự tử tế.",
      },
      {
        title: "Hòa hợp",
        sub: "Tinh thần",
        icon: "/images/values/hoa.svg",
        text: "Tôn trọng sự khác biệt, đoàn kết, hợp lực; khích lệ lối sống hòa hợp với thiên nhiên, cộng đồng và xã hội.",
      },
    ],
    quote:
      "Triết lý “Đức - Trí - Thể - Nhân - Hòa” sẽ góp phần tạo nên những thế hệ công dân tương lai có trách nhiệm, tài năng, biết yêu thương và chung tay xây dựng cộng đồng tốt đẹp.",
    hotline: "1900-888-689",
    website: "https://hoangmaistarschool.edu.vn",
  },
  // File logo: public/images/logos/logo-contest.png
  contest: {
    name: "HNUE Olympic STEM Future Innovators",
    short: "HNUE Olympic STEM",
    logo: "/images/logos/logo-contest.png",
  },
};

/** Logo nhóm (dùng ở thanh điều hướng). */
export const TEAM_LOGO = "/images/logos/logo-team.png";

/** Các logo đơn vị đồng hành / cuộc thi, hiển thị như khu "nhà tài trợ". */
export const PARTNER_LOGOS = [
  { name: "Hung STEM Robotics Lab", logo: ORGS.hsrl.logo },
  { name: "Trường Ngôi Sao Hoàng Mai", logo: ORGS.school.logo },
  { name: ORGS.contest.name, logo: ORGS.contest.logo },
];

// TODO(điền): thay các đoạn "detail" bên dưới bằng nội dung thật và điền "research" (tài liệu có nguồn) cho từng mục.
export const PROBLEM = {
  lead: "Muốn tìm hiểu một di chỉ khảo cổ, ta phải vào tận nơi. Chính việc đó lại dễ ảnh hưởng đến di chỉ, và ở hang động, mái đá còn có thể gây nguy hiểm cho con người.",
  threats: [
    {
      icon: "mountain",
      title: "Di chỉ ở nơi nguy hiểm",
      text: "Hang động, mái đá, vùng núi: tối, hẹp, trơn, khó liên lạc.",
      content: {
        keyPoint: "Hang động có thể **sụt lở hoặc ngập nước bất ngờ**, nên đưa người vào khảo sát luôn có rủi ro.",
        sections: [
          {
            title: "Rủi ro thường gặp",
            bullets: [
              "Nền đá **trơn**, khe **hẹp**, trần **thấp**",
              "Những đoạn **dốc đứng**",
              "Nền đất yếu hoặc vách đá lỏng có thể **sụt lở** khi có người bước vào",
            ],
            paragraphs: [
              "Khảo sát trực tiếp đòi hỏi nhiều trang bị và nhân lực, nhưng rủi ro vẫn luôn hiện hữu, nhất là ở những chỗ **chưa ai từng vào**.",
            ],
          },
        ],
        callouts: [
          {
            tone: "example",
            title: "Ví dụ thực tế: hang Tham Luang (Thái Lan, 2018)",
            text: "**12 cậu bé** và huấn luyện viên vào hang sau buổi tập, rồi mưa lớn làm ngập hang và chặn đường ra. Đến ngày 10/7 tất cả được đưa ra an toàn, nhưng có **thợ lặn cứu hộ đã thiệt mạng**.",
          },
          {
            tone: "solution",
            title: "ARIADNE giải quyết",
            text: "Robot đi vào nơi nguy hiểm **thay cho người**, nên không ai phải bước vào.",
          },
        ],
      } as DetailContent,
      // TODO(điền): chưa tìm được thống kê tai nạn khi khảo sát hang ở Việt Nam; có thì bổ sung thêm.
      research: [
        {
          title: "Tham Luang cave rescue",
          source: "Wikipedia (tổng hợp về vụ cứu hộ hang Tham Luang, Thái Lan, năm 2018); cùng các bản tin của báo chí quốc tế (ví dụ Live5News).",
          url: "https://en.wikipedia.org/wiki/Tham_Luang_cave_rescue",
          kind: "web",
        },
      ] as Research[],
    },
    {
      icon: "gem",
      title: "Hiện vật gắn với lớp đất",
      text: "Nhặt hiện vật ra khỏi chỗ là mất căn cứ để biết tuổi, không thể phục hồi.",
      content: {
        keyPoint: "Chạm hay dời chỗ có thể làm **mất bối cảnh khảo cổ**, vốn quan trọng không kém chính hiện vật.",
        sections: [
          {
            title: "Vì sao dễ hỏng",
            bullets: [
              "Xương, răng, gốm nằm trong lớp đất **hàng nghìn năm**",
              "Chạm vào hoặc dời chỗ có thể làm **vỡ hiện vật**",
              "Vị trí và lớp đất xung quanh mang **thông tin khoa học** mà không thể phục hồi",
            ],
          },
        ],
        callouts: [
          {
            tone: "example",
            title: "Nguyên tắc quốc tế: bảo tồn tại chỗ",
            text: "Hiến chương ICOMOS về Bảo vệ và Quản lý Di sản Khảo cổ (Lausanne, 1990) nêu mục tiêu tổng thể của việc quản lý di sản khảo cổ là **bảo tồn di tích và địa điểm tại chỗ (in situ)**.",
          },
          {
            tone: "solution",
            title: "ARIADNE giải quyết",
            text: "Khảo sát **phi xâm lấn**: chỉ chụp ảnh và đo môi trường, **không chạm vào mẫu**.",
          },
        ],
      } as DetailContent,
      // TODO(điền): đối chiếu văn bản gốc của Luật Di sản văn hóa hiện hành rồi thêm điều khoản cụ thể vào đây.
      research: [
        {
          title: "Hiến chương ICOMOS về Bảo vệ và Quản lý Di sản Khảo cổ (Charter for the Protection and Management of the Archaeological Heritage)",
          source: "ICOMOS, Lausanne, 1990. Điều 6: bảo tồn di tích và địa điểm khảo cổ tại chỗ (in situ).",
          kind: "charter",
        },
      ] as Research[],
    },
    {
      icon: "landmark",
      title: "Người đào bới, đi lại",
      text: "Đào trộm, san lấp phá cả khu đất; đi lại và hơi thở cũng làm đổi môi trường.",
      content: {
        keyPoint: "Con người có thể làm hại di chỉ, từ **san lấp, đào trộm** đến chỉ **đi lại và hít thở** bên trong.",
        callouts: [
          {
            tone: "example",
            title: "Di chỉ Vườn Chuối (Hoài Đức, Hà Nội)",
            text: "Nơi có nhiều mộ táng và gốm Đông Sơn. Máy thi công đã **san gần phẳng gò Mỏ Phượng** dù khu vực đã được khoanh vùng để khai quật.",
          },
          {
            tone: "example",
            title: "Hang Lascaux (Pháp)",
            text: "CO₂ từ hơi thở du khách cùng ánh đèn làm địa y và tinh thể mọc trên vách, hang phải **đóng cửa từ năm 1963**.",
          },
          {
            tone: "solution",
            title: "ARIADNE giải quyết",
            text: "Robot vào **thay người**; hai cảm biến theo dõi nhiệt độ, độ ẩm.",
          },
        ],
      } as DetailContent,
      research: [
        {
          title: "Di chỉ Vườn Chuối lại bị xâm hại",
          source: "Báo Nhân Dân.",
          url: "https://nhandan.vn/di-chi-vuon-chuoi-lai-bi-xam-hai-post376219.html",
          kind: "news",
        },
        {
          title: "How can cave art be damaged?",
          source: "Royal Society of Chemistry.",
          url: "https://edu.rsc.org/resources/dangers-to-cave-art/1547.article",
          kind: "web",
        },
      ] as Research[],
    },
    {
      icon: "link",
      title: "Dữ liệu ghi tay, rời rạc",
      text: "Ảnh và ghi chép nằm nhiều nơi, học sinh và người dân ít được tiếp cận.",
      content: {
        keyPoint: "Nhiều di chỉ chưa được **ghi hình và chia sẻ**, nên học sinh chỉ biết qua chữ, ảnh và lược đồ.",
        callouts: [
          {
            tone: "solution",
            title: "ARIADNE giải quyết",
            text: "Một **website chung** cho nhà khảo cổ, học sinh và người dân: AI gợi ý, chuyên gia xác nhận rồi mới công bố.",
          },
        ],
      } as DetailContent,
      research: [] as Research[],
    },
  ],
  question: "Làm sao khám phá quá khứ mà không phá hủy nó?",
  cave: {
    title: "Hang Thẩm Khuyên (Lạng Sơn)",
    text: "Một di chỉ hang động ở Lạng Sơn từng được các nhà khoa học ghi nhận có răng người cổ Homo erectus và hóa thạch động vật, là kiểu địa điểm cần được khảo sát cẩn trọng.",
    image: "/images/cave/tham-khuyen-1.jpg",
    // Ảnh có đóng dấu nguồn ngay trên ảnh; vẫn ghi thêm ở đây để hiện cạnh ảnh trong cửa sổ chi tiết.
    imageCredit: "Ảnh: Báo và Đài PTTH Lạng Sơn (baolangson.vn)",
    content: {
      keyPoint:
        "Di chỉ hang động từng cho hóa thạch **răng người cổ Homo erectus** và **vượn khổng lồ**: mỗi vị trí trong hang đều chứa thông tin khoa học.",
      facts: [
        { label: "Vị trí", value: "Lạng Sơn", note: "Xã Tân Văn, huyện Bình Gia; cách Hà Nội khoảng 125 km về phía đông bắc" },
        { label: "Xếp hạng", value: "Cấp quốc gia", note: "Di tích lịch sử, xếp hạng năm 1993" },
        { label: "Niên đại", value: "~475.000 năm", note: "Định tuổi ESR trên men răng và trầm tích (PNAS, 1996)" },
        { label: "Hóa thạch chính", value: "Răng người cổ", note: "Homo erectus, Gigantopithecus blacki, đười ươi" },
      ],
      timeline: [
        { when: "1964", text: "Viện Khảo cổ học Việt Nam cùng chuyên gia cổ sinh của CHDC Đức (cũ) **khai quật** hang." },
        {
          when: "1965",
          text: "Theo Bảo tàng Lịch sử Quốc gia, **phát hiện hóa thạch răng người vượn** trong các mái đá Thẩm Khuyên và Thẩm Hai.",
        },
        { when: "1993", text: "Hang được **xếp hạng di tích** lịch sử cấp quốc gia." },
        { when: "1996", text: "Công bố kết quả **định tuổi bằng ESR** trên tạp chí PNAS: các lớp chứa hóa thạch chính bồi tụ khoảng 475.000 năm trước." },
      ],
      sections: [
        {
          title: "Hóa thạch tìm thấy",
          paragraphs: ["Theo Wikipedia tiếng Việt, các mẫu hóa thạch ở đợt khai quật 1964 gồm:"],
          bullets: [
            "**9 răng người vượn**",
            "**1 răng vượn khổng lồ** (Gigantopithecus)",
            "Hàng trăm răng **khỉ đuôi dài**",
            "Vài chục răng **đười ươi** và **voi**",
          ],
        },
        {
          title: "Vị trí",
          paragraphs: ["Hang cách thị trấn Bình Gia khoảng **7 km** về phía đông nam và cách thành phố Lạng Sơn khoảng **68 km**."],
        },
      ],
      callouts: [
        {
          tone: "caution",
          title: "Vì sao cần khảo sát cẩn trọng",
          text: "Mỗi vị trí hiện vật nằm đều mang thông tin, và **chỉ một lần giẫm hay chạm nhầm** cũng có thể làm mất thông tin ấy.",
        },
      ],
    } as DetailContent,
    // TODO(điền): tên người phát hiện và khai quật ban đầu (cần tra tài liệu của Viện Khảo cổ học Việt Nam, chưa xác nhận nên chưa ghi lên web);
    // thêm đường dẫn bài của Bảo tàng Lịch sử Quốc gia. Không dùng thông tin "thuộc kỷ Jura" của Wikipedia tiếng Anh vì sai.
    research: [
      {
        title: "Dated co-occurrence of Homo erectus and Gigantopithecus from Tham Khuyen Cave, Vietnam",
        source: "Ciochon, R., Vũ Thế Long và cộng sự (1996). PNAS 93(7): 3016–3020.",
        url: "https://doi.org/10.1073/pnas.93.7.3016",
        kind: "paper",
      },
      {
        title: "Hóa thạch răng người vượn ở hang Thẩm Khuyên và Thẩm Hai (Bình Gia, Lạng Sơn)",
        source: "Bảo tàng Lịch sử Quốc gia (Việt Nam): phát hiện năm 1965, khoảng 500.000 đến 400.000 năm trước.",
        kind: "museum",
      },
      {
        title: "Hang Thẩm Khuyên",
        source:
          "Wikipedia tiếng Việt (nguồn tổng hợp, để tra cứu vị trí, xếp hạng và đợt khai quật 1964). Trang này ghi niên đại khoảng 250.000 năm mà không nêu phương pháp, khác với kết quả ESR trong bài PNAS 1996.",
        url: "https://vi.wikipedia.org/wiki/Hang_Th%E1%BA%A9m_Khuy%C3%AAn",
        kind: "web",
      },
    ] as Research[],
  },
};

export const IDEA = {
  lead: "Mỗi thành viên đề xuất, cả đội gom được 5 ý tưởng rồi chấm theo 5 tiêu chí, mỗi tiêu chí từ 1 đến 5 điểm.",
  criteria: [
    { icon: "shield", title: "An toàn (AT)", text: "An toàn cho con người." },
    { icon: "landmark", title: "Bảo tồn (BT)", text: "Không làm hại di chỉ." },
    { icon: "scan", title: "Lối hẹp (LH)", text: "Đi được vào lối hẹp." },
    { icon: "wrench", title: "Khả thi (KT)", text: "Học sinh làm được." },
    { icon: "zap", title: "Chi phí (CP)", text: "Chi phí thấp." },
  ],
  /** Điểm theo thứ tự AT, BT, LH, KT, CP. */
  options: [
    { name: "Người vào trực tiếp", scores: [1, 2, 4, 5, 2] },
    { name: "Flycam bay vào chụp", scores: [4, 1, 1, 3, 4] },
    { name: "Thả camera bằng cáp treo", scores: [4, 3, 1, 2, 2] },
    { name: "Robot tự hành", scores: [5, 4, 4, 1, 1] },
    { name: "Robot bánh xích điều khiển từ xa + website", scores: [5, 4, 4, 4, 5] },
  ],
  result: "Chọn: robot bánh xích điều khiển từ xa + website (22/25 điểm)",
};

export const SYSTEM = {
  lead: "ARIADNE gồm một robot khảo sát và một website, phối hợp để khảo sát an toàn và không chạm vào hiện vật.",
  hardware: [
    { icon: "bot", title: "Robot bánh xích", text: "LEGO SPIKE Prime lập trình bằng Pybricks, có đèn LED, di chuyển trong hang thay cho người." },
    { icon: "scan", title: "Camera IMX219", text: "Raspberry Pi Zero 2 W truyền hình trực tiếp về website; camera xoay được bằng mô-tơ riêng." },
    { icon: "zap", title: "Cảm biến DHT11", text: "Hai cảm biến đo nhiệt độ, độ ẩm; mạch ESP32-C5 đọc và gửi số liệu lên website." },
  ],
  software: [
    {
      icon: "sparkles",
      title: "AI gợi ý, chuyên gia quyết định",
      text: "AI phân tích ảnh và gợi ý loại hiện vật; nhà khảo cổ là người quyết định cuối cùng.",
    },
    {
      icon: "globe",
      title: "Nền tảng web",
      text: "Hiển thị và lưu toàn bộ dữ liệu theo thời gian thực, mở cho cộng đồng cùng khám phá.",
    },
    {
      icon: "message",
      title: "Chatbot hướng dẫn",
      text: "Giải đáp về từng hiện vật như một hướng dẫn viên bảo tàng thông minh.",
    },
  ],
  summary: "Robot lo việc đi vào và quan sát, website lo việc nhận diện, lưu trữ và chia sẻ.",
  image: "/images/diagrams/system-overview.png",
};

// Dự án gồm MỘT robot và một website (không có robot hỗ trợ hay trạm tín hiệu).
export const STEPS = [
  {
    icon: "bot",
    title: "Robot khảo sát",
    text: "Một robot bánh xích (LEGO SPIKE Prime, lập trình Pybricks) đi vào hang thay cho người, có đèn LED chiếu sáng. Camera IMX219 trên Raspberry Pi Zero 2 W truyền hình trực tiếp về website.",
  },
  {
    icon: "scan",
    title: "Chụp và nhận diện",
    text: "Nhà khảo cổ xem hình trên website và bấm chụp, hoặc để web tự chụp khi robot dừng. AI Gemini gợi ý loại hiện vật, chất liệu, niên đại; nhà khảo cổ kiểm tra, chỉnh sửa rồi lưu vào kho riêng.",
  },
  {
    icon: "shield",
    title: "Bảo vệ và chia sẻ",
    text: "Robot khảo sát phi xâm lấn, không chạm vào hiện vật. Hai cảm biến DHT11 đo nhiệt độ, độ ẩm và website cảnh báo khi vượt ngưỡng. Hiện vật được đăng lên cộng đồng, có chatbot giải thích.",
  },
];
export const STEPS_NOTE = "Không ai phải bước vào nơi nguy hiểm, và hiện vật không bị chạm tới.";

// ---------------------------------------------------------------------------
// Lộ trình phiên bản robot (bấm vào từng mốc để xem chi tiết)
// ---------------------------------------------------------------------------
export interface Metric {
  label: string;
  /** Chuỗi hiển thị; null nghĩa là chưa đo ("Đang đo"). */
  value: string | null;
  /** 0-100 để vẽ thanh; bỏ trống nếu không phải phần trăm. */
  percent?: number;
}

export interface RobotVersion {
  id: "v1" | "v2" | "v3" | "v4";
  label: string;
  title: string;
  current?: boolean;
  summary: string;
  improvements: string[];
  image: string;
  /** Con số nổi bật trên thẻ (không có thì lấy kết quả đầu tiên). */
  headline?: { value: string; label: string };
  detail: {
    challenge: string;
    changes: string[];
    structure: string[];
    web?: string[];
    results: Metric[];
    resultsNote?: string;
    takeaway: string;
  };
}

/** Số đo trong sổ tay mục VIII (đo ngày 28/11/2026). Đổi thành false để cả bảng hiện "Chờ số đo". */
const V4_TESTS_CONFIRMED: boolean = true;

function v4Test(label: string, value: string): Metric {
  return { label, value: V4_TESTS_CONFIRMED ? value : null };
}

export const VERSIONS: RobotVersion[] = [
  {
    id: "v1",
    label: "V1",
    title: "Chạy được, nhưng chưa nhìn rõ trong tối",
    summary: "Phiên bản đầu tiên trên nền LEGO SPIKE Prime.",
    improvements: ["Di chuyển được bằng LEGO SPIKE Prime", "Có khả năng phát hiện vật cản"],
    image: "/images/robot/robot-v1.jpg",
    detail: {
      challenge: "Chưa có đèn: trong tối robot chỉ nhận đúng vật cản 20% số lần.",
      changes: ["Dựng robot đầu tiên, chứng minh ý tưởng di chuyển được."],
      structure: ["LEGO SPIKE Prime, bánh thường, camera M-Vision"],
      results: [{ label: "Nhận đúng vật cản trong tối", value: "20%", percent: 20 }],
      takeaway: "Hang động thiếu sáng: cần giải quyết ánh sáng trước tiên.",
    },
  },
  {
    id: "v2",
    label: "V2",
    title: "Có đèn, nhưng bánh bị trượt",
    summary: "Bổ sung chiếu sáng để quan sát trong hang tối.",
    improvements: ["Thêm 2 đèn LED chiếu chéo", "Phát hiện: bánh thường trượt trên dốc đá rời"],
    image: "/images/robot/robot-v2.jpg",
    detail: {
      challenge: "Bánh thường trượt lùi trên dốc đá rời; qua chỗ lồi lõm thì rung, ảnh nhòe.",
      changes: ["Thêm 2 đèn LED chiếu chéo, ít lóa."],
      structure: ["Nền tảng điều khiển: LEGO SPIKE Prime", "Bánh xe thường"],
      results: [{ label: "Leo dốc tối đa", value: "15°" }],
      takeaway: "Ánh sáng chưa đủ: robot cần bám đường tốt hơn.",
    },
  },
  {
    id: "v3",
    label: "V3",
    title: "Bánh xích, đi vững hơn",
    summary: "Thay bánh thường bằng bánh xích; robot còn mang tay gắp.",
    improvements: ["Bánh xích 2,5 × 15 cm", "Leo dốc 24° (trước 15°)", "Ít rung hơn"],
    image: "/images/robot/robot-v3.jpg",
    detail: {
      challenge: "Ảnh còn mờ và không lên web, tay gắp nhấc mẫu, các bộ phận rời nhau.",
      changes: ["Dùng bánh xích: nhiều mấu bám cùng lúc, phủ qua chỗ lồi lõm."],
      structure: ["LEGO SPIKE Prime, bánh xích, tay gắp", "Camera M-Vision 640 × 480"],
      results: [
        { label: "Leo dốc", value: "24°" },
        { label: "Chi tiết đọc được ở 15 cm", value: "7 mm" },
      ],
      takeaway: "Đi được rồi, nhưng còn phải nhìn rõ và không được chạm hiện vật.",
    },
  },
  {
    id: "v4",
    label: "V4",
    title: "Khung mới, camera rõ hơn, phi xâm lấn",
    current: true,
    summary: "Phiên bản ARIADNE: khung mới, camera IMX219, hai mạch riêng và website.",
    improvements: [
      "Khung mới, hạ trọng tâm",
      "Camera IMX219 8 MP, xoay ±90°",
      "Bỏ tay gắp, chỉ quan sát và đo",
      "Tách mạch video và mạch cảm biến",
    ],
    image: "/images/robot/robot-v4.jpg",
    // 3280×2464 so với 640×480: so số điểm ảnh của cảm biến, không phải kết quả đo.
    headline: { value: "~26×", label: "Điểm ảnh cảm biến so với camera cũ" },
    detail: {
      challenge: "Sửa các tồn tại của bản cũ: ảnh mờ, tay gắp chạm mẫu, các phần rời nhau, chỉ nhà khảo cổ dùng được.",
      changes: [
        "Thử OV5647 chưa đủ nét, đổi sang IMX219 8 MP nối cổng CSI.",
        "Bỏ tay gắp vì nhấc mẫu làm mất căn cứ xác định tuổi.",
        "Tách 2 mạch để hết lag: Pi chỉ phát video, ESP32-C5 đọc cảm biến.",
        "Chỉnh tiêu cự, xoay hình, đèn chiếu chéo; đặt DHT11 xa nguồn nhiệt.",
        "Gom hình ảnh, số liệu và kho hiện vật về một website.",
      ],
      structure: [
        "Dài 21 cm, rộng 18 cm, cao 15 cm (tính cả camera); khoảng 1,5 kg",
        "LEGO SPIKE Prime lập trình bằng Pybricks: 2 mô-tơ di chuyển, 1 mô-tơ xoay camera",
        "Camera IMX219 trên Raspberry Pi Zero 2 W; 2 đèn LED hai bên",
        "ESP32-C5 đọc 2 cảm biến DHT11, gửi số liệu mỗi 1 giây",
        "Áp suất lên nền khoảng 2.000 Pa (tính toán), nhẹ hơn người 50 kg khoảng 8 lần",
      ],
      web: [
        "Đăng nhập (email và Google), phân quyền khách, thành viên, nhà khảo cổ",
        "Bản đồ di chỉ, bộ sưu tập hiện vật, chế độ tìm hiểu có chatbot",
        "AI Gemini gợi ý, nhà khảo cổ xác nhận trước khi đăng",
        "Thư viện ảnh robot tự chụp và trợ lý phân tích ảnh",
        "Giám sát, lưu lịch sử nhiệt độ và độ ẩm; xuất phiếu hiện vật PDF, CSV",
      ],
      results: [
        v4Test("T1. Vật cản trong tối", "19/20"),
        v4Test("T2. Đi hết lộ trình", "10/10"),
        v4Test("T3. Leo dốc", "24°"),
        v4Test("T4. Chi tiết đọc được ở 15 cm", "4 mm"),
        v4Test("T5. Video trực tiếp 720p", "~43 hình/s"),
        v4Test("T6. DHT11 lệch so với nhiệt ẩm kế", "1,4 °C; 3,8%"),
        v4Test("T7. AI nhận đúng hiện vật", "26/30"),
        v4Test("T8. Số lần chạm mẫu", "0"),
      ],
      resultsNote: "Đo trên sa bàn mô phỏng hang 175 × 100 cm ngày 28/11/2026, chưa thử ở hang thật.",
      takeaway: "Từ một robot biết đi, ARIADNE trở thành một hệ thống khảo sát liên kết.",
    },
  },
];

export const IMPACT = {
  main: [
    { icon: "shield", title: "Khám phá không rủi ro cho con người", text: "Robot đi vào nơi nguy hiểm thay cho người." },
    { icon: "zap", title: "Biến ảnh quét thành hiểu biết", text: "AI và chatbot giúp hiểu nhanh về hiện vật vừa ghi nhận." },
    { icon: "landmark", title: "Bảo vệ di sản không hư hại", text: "Khảo sát phi xâm lấn, hiện vật được giữ nguyên." },
  ],
  beyond: {
    title: "Không chỉ cho khảo cổ",
    text: "Cùng nền tảng này có thể hỗ trợ cứu hộ, kiểm tra đường hầm và ứng phó thiên tai.",
    tags: ["Cứu hộ", "Kiểm tra đường hầm", "Ứng phó thiên tai"],
  },
  feedback:
    "Chúng tôi đã chia sẻ giải pháp với thầy cô câu lạc bộ robot, các chuyên gia khảo cổ và các bạn học sinh, rồi dùng phản hồi của họ để cải tiến website.",
};

export const LIMITS = {
  limits: [
    "Người lái điều khiển hoàn toàn, chưa có bản đồ hang.",
    "Raspberry Pi Zero 2 W (RAM 512 MB) mới phát được 720p.",
    "Camera IMX219 lấy nét bằng tay và phải chiếu đèn.",
    "DHT11 sai số ±2 °C, ±5% và chưa đo CO₂.",
    "Đá chắn Wi-Fi, vào sâu dễ mất hình.",
    "AI có thể gợi ý sai khi ảnh tối và cần Internet.",
    "Chưa đo thời gian chạy pin, mới thử trên sa bàn.",
  ],
  next: [
    "Gắn LiDAR và SLAM để tự đi, tự tránh vật cản, dựng bản đồ 3D.",
    "Nâng lên Raspberry Pi 5 để chạy AI ngay trên robot.",
    "Camera Module 3 tự lấy nét, bản NoIR dùng đèn hồng ngoại.",
    "DHT22 và thêm cảm biến CO₂.",
    "Thả trạm nối sóng; mất sóng thì lưu video vào thẻ nhớ.",
    "Huấn luyện AI riêng, dựng mô hình 3D hiện vật.",
    "Đo pin, thử ở di chỉ thật khi được cơ quan quản lí cho phép.",
  ],
};

export const GUIDE = [
  {
    id: "guest",
    label: "Khách",
    steps: [
      "Đọc trang giới thiệu để hiểu dự án.",
      "Bấm Đăng ký, dùng email hoặc tài khoản Google.",
      "Sau khi đăng nhập, bạn được vào mục Cộng đồng.",
    ],
    cta: { href: "/auth?tab=register", label: "Đăng ký ngay" },
  },
  {
    id: "member",
    label: "Thành viên",
    steps: [
      "Mở Cộng đồng, chọn một di chỉ trên bản đồ.",
      "Xem các hiện vật theo thời gian đăng; bấm Tìm hiểu để xem ảnh, thông tin và hỏi chatbot ngay.",
      "Bấm vào thẻ để mở trang đầy đủ, bình luận và thích bài.",
      "Gửi đóng góp (ảnh và mô tả); nhà khảo cổ sẽ kiểm duyệt trước khi hiển thị.",
    ],
    cta: { href: "/community", label: "Vào cộng đồng" },
  },
  {
    id: "expert",
    label: "Nhà khảo cổ",
    steps: [
      "Giám sát: xem camera và số liệu nhiệt độ, độ ẩm theo thời gian thực.",
      "Chụp mẫu: AI gợi ý thông tin, bạn kiểm tra và chỉnh sửa.",
      "Thư viện ảnh: để web tự chụp khi robot dừng, hỏi trợ lý về ảnh, rồi tạo hiện vật từ ảnh.",
      "Kho riêng: lưu nháp, hoàn thiện rồi bấm Đăng lên cộng đồng.",
      "Kiểm duyệt đóng góp của thành viên, xem nhật ký hoạt động và chỉnh cài đặt.",
    ],
    note: "Quyền nhà khảo cổ do dự án xác minh và cấp. Xem video camera cần mở bản web chạy tại chỗ trong cùng mạng với robot.",
    cta: { href: "/lab/monitor", label: "Vào khu khảo cổ" },
  },
] as const;

// TODO(điền): câu nhắn gửi ban giám khảo (nếu có). Tên đội trên chân trang (PROJECT.teamName = "NSHMxHSRL_pots") có thể bắt nguồn từ
// "Fossil Pots": cần đội xác nhận cách viết chính xác.
export const TEAM_INTRO =
  "Tiền thân của chúng tôi là đội Fossil Pots gồm 7 thành viên, từng tham gia cuộc thi FIRST LEGO League (FLL) 2026 mùa UNEARTHED, mùa giải có chủ đề khảo cổ học, tại Hà Nội và vòng châu Á mở rộng ở Bắc Kinh. Chúng tôi, những học sinh lớp 9A0 trường Ngôi Sao Hoàng Mai, chọn tiếp tục phát triển dự án thành ARIADNE với sự đồng hành của Hung STEM Robotics Lab, vì mong muốn đưa dự án đi xa hơn, lan tỏa đến mọi người và thế hệ trẻ Việt Nam.";

/** Thành tích nổi bật của cả nhóm, hiện thành các thẻ nhỏ ở mục Giới thiệu nhóm. */
export const TEAM_ACHIEVEMENTS = [
  "FLL 2026 UNEARTHED, vòng Hà Nội: Top 2 chung cuộc, giải thưởng Top 1 Robot Game",
  "FLL 2026 UNEARTHED, vòng châu Á mở rộng tại Bắc Kinh (Trung Quốc), tháng 8/2026: Giải nhì Robot Performance",
];

// Thành tích cả đội ở FLL 2026 UNEARTHED (dùng cho phần chi tiết từng thành viên).
const FLL_2026 =
  "Cùng cả đội tại FLL 2026 UNEARTHED: Top 2 chung cuộc và giải thưởng Top 1 Robot Game ở vòng Hà Nội; Giải nhì Robot Performance ở vòng châu Á mở rộng tại Bắc Kinh (Trung Quốc), tháng 8/2026.";

export const TEAM = [
  {
    name: "Đoàn Diệp Chi",
    role: "Đội trưởng",
    grade: "9A0",
    photo: "/images/team/chi.jpg",
    detail: ["Đội trưởng của nhóm, học sinh lớp 9A0 trường Ngôi Sao Hoàng Mai. Có 1 năm kinh nghiệm robotics.", FLL_2026],
  },
  {
    name: "Vũ Bảo Ngân",
    role: "Thành viên",
    grade: "9A0",
    photo: "/images/team/ngan.jpg",
    detail: ["Thành viên của nhóm, học sinh lớp 9A0 trường Ngôi Sao Hoàng Mai. Có 1 năm kinh nghiệm robotics.", FLL_2026],
  },
  {
    name: "Lê Viết Thắng",
    role: "Thành viên",
    grade: "9A0",
    photo: "/images/team/thang.jpg",
    detail: [
      "Thành viên của nhóm, học sinh lớp 9A0 trường Ngôi Sao Hoàng Mai. Có 2 năm kinh nghiệm robotics.",
      FLL_2026,
      "FLL 2025 Submerged, vòng miền Bắc: Top 7 chung cuộc và giải thưởng Thiết kế robot.",
      "WRO: Top 8 miền Bắc, Top 15 quốc gia.",
      "Robotics For Good 2026: Giải nhất vòng Hà Nội, Giải ba quốc gia.",
    ],
  },
];
