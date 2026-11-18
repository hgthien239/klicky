import type { Artist, Booking } from "@/types";

const images = {
  kh: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=900&auto=format&fit=crop&q=85",
  an: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=900&auto=format&fit=crop&q=85",
  linh: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=900&auto=format&fit=crop&q=85",
  minh: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=900&auto=format&fit=crop&q=85",
  cover1:
    "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1600&auto=format&fit=crop&q=85",
  cover2:
    "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=1600&auto=format&fit=crop&q=85",
  cover3:
    "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?w=1600&auto=format&fit=crop&q=85",
  work1:
    "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=1000&auto=format&fit=crop&q=85",
  work2:
    "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=1000&auto=format&fit=crop&q=85",
  work3:
    "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=1000&auto=format&fit=crop&q=85",
  work4:
    "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1000&auto=format&fit=crop&q=85",
};

export const seedArtists: Artist[] = [
  {
    uid: "demo-artist-khoi",
    slug: "tran-minh-khoi",
    stageName: "Trần Minh Khôi",
    avatarUrl: images.kh,
    coverUrl: images.cover1,
    bio: "Mình chuyên thực hiện các bộ ảnh chân dung, couple và thời trang theo phong cách Korean, Douyin, Vintage và Editorial. Phần hậu kỳ tập trung vào retouch da tự nhiên, giữ kết cấu và màu sắc đúng với tinh thần của buổi chụp.",
    city: "TP. Hồ Chí Minh",
    district: "Bình Thạnh",
    services: ["PHOTOGRAPHY", "RETOUCH"],
    styles: [
      "Hàn Quốc",
      "Douyin",
      "Vintage",
      "Editorial",
      "Minimalist",
      "Street",
      "Cinematic",
      "Corporate",
    ],
    startingPrice: 500000,
    ratingAvg: 4.9,
    reviewCount: 38,
    packages: [
      {
        id: "basic-portrait",
        name: "Basic Portrait",
        description: "1 giờ chụp · 5 ảnh chỉnh màu",
        price: 500000,
      },
      {
        id: "premium-portrait",
        name: "Premium Portrait",
        description: "2 giờ chụp · 10 ảnh retouch",
        price: 900000,
      },
      {
        id: "couple",
        name: "Couple Photography",
        description: "2 giờ chụp · 15 ảnh chỉnh sửa",
        price: 1200000,
      },
      {
        id: "editorial",
        name: "Editorial Concept",
        description: "2 giờ chụp · 10 ảnh retouch chuyên sâu",
        price: 1500000,
      },
    ],
    addons: [
      { id: "skin", name: "Skin Retouch · mỗi ảnh", price: 50000 },
      { id: "color", name: "Color Grading · mỗi ảnh", price: 30000 },
    ],
    portfolio: [
      {
        id: "k1",
        title: "Chân dung tự nhiên",
        imageUrl: images.work1,
      },
      {
        id: "k2",
        title: "Editorial in motion",
        imageUrl: images.work4,
      },
      {
        id: "k3",
        title: "Soft light portrait",
        imageUrl: images.work3,
      },
      {
        id: "k4",
        title: "Urban stories",
        imageUrl: images.cover2,
      },
    ],
    bookedSlots: [],
    availability: "Thứ 2 – Thứ 6: 08:00 – 19:00 · Cuối tuần: 06:00 – 20:00",
    socialLinks: {
      facebook: "https://facebook.com",
      instagram: "https://instagram.com",
    },
  },
  {
    uid: "demo-artist-an",
    slug: "nguyen-ha-an",
    stageName: "Nguyễn Hà An",
    avatarUrl: images.an,
    coverUrl: images.cover2,
    bio: "Makeup theo hướng trong trẻo, tôn đường nét riêng và phù hợp với từng concept. An nhận makeup cá nhân, makeup chụp ảnh và makeup cô dâu phong cách hiện đại.",
    city: "TP. Hồ Chí Minh",
    district: "Quận 3",
    services: ["MAKEUP"],
    styles: ["Hàn Quốc", "Douyin", "Minimalist", "Cô dâu"],
    startingPrice: 450000,
    ratingAvg: 5.0,
    reviewCount: 26,
    packages: [
      {
        id: "daily",
        name: "Soft Glam",
        description: "Makeup cá nhân",
        price: 450000,
      },
      {
        id: "photo",
        name: "Camera Ready",
        description: "Makeup chụp ảnh",
        price: 650000,
      },
      {
        id: "bridal",
        name: "Modern Bridal",
        description: "Makeup cô dâu",
        price: 1500000,
      },
    ],
    addons: [
      { id: "hair", name: "Tạo kiểu tóc", price: 250000 },
      { id: "lashes", name: "Mi giả cao cấp", price: 80000 },
    ],
    portfolio: [
      { id: "a1", title: "Rose blush", imageUrl: images.an },
      {
        id: "a2",
        title: "Clean girl",
        imageUrl: images.work2,
      },
      {
        id: "a3",
        title: "Soft bridal",
        imageUrl: images.work3,
      },
      {
        id: "a4",
        title: "Daily glow",
        imageUrl: images.work1,
      },
    ],
    bookedSlots: [],
    availability: "Thứ 2 – Chủ nhật: 08:00 – 20:00",
  },
  {
    uid: "demo-artist-linh",
    slug: "le-thao-linh",
    stageName: "Lê Thảo Linh",
    avatarUrl: images.linh,
    coverUrl: images.cover3,
    bio: "Linh theo đuổi hình ảnh mềm mại, tối giản và giàu cảm xúc. Các gói dịch vụ kết hợp makeup cùng chụp ảnh được thiết kế để khách hàng có trải nghiệm liền mạch từ chuẩn bị đến thành phẩm.",
    city: "TP. Hồ Chí Minh",
    district: "Phú Nhuận",
    services: ["MAKEUP", "PHOTOGRAPHY"],
    styles: ["Hàn Quốc", "Vintage", "Minimalist", "Cinematic"],
    startingPrice: 1200000,
    ratingAvg: 4.8,
    reviewCount: 19,
    packages: [
      {
        id: "portrait",
        name: "Portrait Session",
        description: "Makeup kết hợp chụp ảnh chân dung",
        price: 1200000,
      },
      {
        id: "vintage",
        name: "Vintage Story",
        description: "Makeup kết hợp chụp ảnh phong cách Vintage",
        price: 1800000,
      },
    ],
    addons: [
      { id: "extra", name: "Thêm 5 ảnh retouch", price: 200000 },
      { id: "print", name: "In ảnh 10×15 (5 tấm)", price: 100000 },
    ],
    portfolio: [
      {
        id: "l1",
        title: "Golden hour",
        imageUrl: images.cover3,
      },
      {
        id: "l2",
        title: "Sunday portrait",
        imageUrl: images.work4,
      },
      {
        id: "l3",
        title: "Quiet details",
        imageUrl: images.work3,
      },
      {
        id: "l4",
        title: "Soft focus",
        imageUrl: images.work2,
      },
    ],
    bookedSlots: [],
    availability: "Nhận lịch theo tuần · 09:00 – 19:00",
  },
  {
    uid: "demo-artist-minh",
    slug: "pham-quang-minh",
    stageName: "Phạm Quang Minh",
    avatarUrl: images.minh,
    coverUrl: images.work4,
    bio: "Retoucher chuyên xử lý chân dung, ảnh thời trang và hình ảnh thương hiệu. Ưu tiên hậu kỳ sạch, tự nhiên, giữ chi tiết và thống nhất màu sắc trên toàn bộ bộ ảnh.",
    city: "TP. Hồ Chí Minh",
    district: "Thủ Đức",
    services: ["RETOUCH"],
    styles: ["Editorial", "Corporate", "Minimalist", "Cinematic"],
    startingPrice: 30000,
    ratingAvg: 4.9,
    reviewCount: 31,
    packages: [
      {
        id: "skin",
        name: "Natural Skin",
        description: "Retouch da và xử lý khuyết điểm · mỗi ảnh",
        price: 50000,
      },
      {
        id: "fashion",
        name: "Fashion Retouch",
        description: "Retouch thời trang chuyên sâu · mỗi ảnh",
        price: 120000,
      },
      {
        id: "batch",
        name: "Color Batch",
        description: "Chỉnh màu đồng bộ cho bộ ảnh",
        price: 300000,
      },
    ],
    addons: [{ id: "rush", name: "Ưu tiên trong 24 giờ", price: 200000 }],
    portfolio: [
      {
        id: "m1",
        title: "Portrait retouch",
        imageUrl: images.work1,
      },
      {
        id: "m2",
        title: "Campaign finish",
        imageUrl: images.work4,
      },
      {
        id: "m3",
        title: "Clean skin",
        imageUrl: images.work3,
      },
    ],
    bookedSlots: [],
    availability: "Thứ 2 – Thứ 7: 10:00 – 20:00",
  },
];

export const seedBookings: Booking[] = [];
