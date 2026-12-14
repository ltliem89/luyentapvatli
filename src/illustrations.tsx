// Hình minh họa hiện tượng cho 20 câu ôn tập Vật lí 10.
// Vẽ bằng khối hình đơn giản trong web, không dùng ảnh ngoài, không ghi đáp án số.
// Luyện tập: giữ nhãn gợi ý. Kiểm tra: gỡ nhãn gợi ý ở Câu 3, 4, 6, 7, 10, 14, 15, 16, 18, 20.

const BLUE = '#2563eb' // chuyển động / vận tốc
const RED = '#dc2626' // lực / hợp lực
const ORANGE = '#ea580c' // ma sát
const GREEN = '#16a34a' // kết luận
const INK = '#17233f'
const GREY = '#64748b'

// Các câu phải gỡ nhãn gợi ý khi ở chế độ Kiểm tra
const HIDE_HINT_IN_TEST = new Set([3, 4, 6, 7, 10, 14, 15, 16, 18, 20])

interface TableRow { symbol: string; meaning: string; unit: string; kind: 'Đã biết' | 'Cần tìm' }

const tables: Record<number, TableRow[]> = {
  1: [
    { symbol: 'v, d', meaning: 'vận tốc, độ dịch chuyển', unit: 'm/s, m', kind: 'Đã biết' },
    { symbol: 'ΣF = Fₕₗ, Fₘₛₜ', meaning: 'hợp lực, lực ma sát trượt', unit: 'N', kind: 'Cần tìm' },
  ],
  2: [
    { symbol: 'ΣF = Fₕₗ', meaning: 'hợp lực tác dụng lên vật', unit: 'N', kind: 'Đã biết' },
    { symbol: 'a', meaning: 'gia tốc của vật', unit: 'm/s²', kind: 'Cần tìm' },
  ],
  3: [
    { symbol: 's', meaning: 'quãng đường', unit: 'm', kind: 'Đã biết' },
    { symbol: 'd', meaning: 'độ dịch chuyển', unit: 'm', kind: 'Cần tìm' },
  ],
  4: [
    { symbol: 'v, a', meaning: 'vận tốc, gia tốc', unit: 'm/s, m/s²', kind: 'Đã biết' },
    { symbol: 'Đúng / Sai', meaning: 'nhận định đúng hay sai', unit: '—', kind: 'Cần tìm' },
  ],
  5: [
    { symbol: '100 m, 20 m', meaning: 'đoạn đi về đông, đoạn quay về tây', unit: 'm', kind: 'Đã biết' },
    { symbol: '25 s, 15 s', meaning: 'thời gian từng đoạn', unit: 's', kind: 'Đã biết' },
    { symbol: 's, d', meaning: 'quãng đường, độ dịch chuyển', unit: 'm', kind: 'Cần tìm' },
    { symbol: 'vₜb', meaning: 'tốc độ và vận tốc trung bình', unit: 'm/s', kind: 'Cần tìm' },
  ],
  6: [
    { symbol: '5 m/s', meaning: 'vận tốc ca nô so với nước', unit: 'm/s', kind: 'Đã biết' },
    { symbol: '3 m/s', meaning: 'vận tốc dòng nước so với bờ', unit: 'm/s', kind: 'Đã biết' },
    { symbol: '240 m', meaning: 'độ dài đoạn sông', unit: 'm', kind: 'Đã biết' },
    { symbol: 'v, t', meaning: 'vận tốc so với bờ, thời gian', unit: 'm/s, s', kind: 'Cần tìm' },
  ],
  7: [
    { symbol: '(0; 10)', meaning: 'điểm đầu trên đồ thị d–t', unit: 's; m', kind: 'Đã biết' },
    { symbol: '(6; 40)', meaning: 'điểm cuối đoạn nghiêng', unit: 's; m', kind: 'Đã biết' },
    { symbol: 'v', meaning: 'vận tốc trong 6 s đầu', unit: 'm/s', kind: 'Cần tìm' },
  ],
  8: [
    { symbol: 'v₀ = 0', meaning: 'vận tốc ban đầu (từ nghỉ)', unit: 'm/s', kind: 'Đã biết' },
    { symbol: 'a, t', meaning: 'gia tốc, thời gian', unit: 'm/s², s', kind: 'Đã biết' },
    { symbol: 'v', meaning: 'vận tốc sau thời gian t', unit: 'm/s', kind: 'Cần tìm' },
  ],
  9: [
    { symbol: 'v₀ = 0', meaning: 'vận tốc ban đầu (từ nghỉ)', unit: 'm/s', kind: 'Đã biết' },
    { symbol: 'a, t', meaning: 'gia tốc, thời gian', unit: 'm/s², s', kind: 'Đã biết' },
    { symbol: 'd', meaning: 'độ dịch chuyển', unit: 'm', kind: 'Cần tìm' },
  ],
  10: [
    { symbol: 'v₀, v', meaning: 'vận tốc đầu, vận tốc sau', unit: 'm/s', kind: 'Đã biết' },
    { symbol: 'a', meaning: 'gia tốc', unit: 'm/s²', kind: 'Đã biết' },
    { symbol: 'd', meaning: 'độ dịch chuyển', unit: 'm', kind: 'Cần tìm' },
  ],
  11: [
    { symbol: 'm, a', meaning: 'khối lượng, gia tốc', unit: 'kg, m/s²', kind: 'Đã biết' },
    { symbol: 'g', meaning: 'gia tốc rơi tự do', unit: 'm/s²', kind: 'Đã biết' },
    { symbol: 'ΣF = Fₕₗ, T', meaning: 'hợp lực, lực căng dây', unit: 'N', kind: 'Cần tìm' },
  ],
  12: [
    { symbol: '5 N, 12 N', meaning: 'hai lực vuông góc', unit: 'N', kind: 'Đã biết' },
    { symbol: 'm, μₜ', meaning: 'khối lượng, hệ số ma sát trượt', unit: 'kg, —', kind: 'Đã biết' },
    { symbol: 'Fₕₗ, Fₘₛₜ', meaning: 'hợp lực, lực ma sát trượt', unit: 'N', kind: 'Cần tìm' },
  ],
  13: [
    { symbol: 'Δv', meaning: 'độ thay đổi vận tốc', unit: 'm/s', kind: 'Đã biết' },
    { symbol: 'Δt', meaning: 'khoảng thời gian', unit: 's', kind: 'Đã biết' },
    { symbol: 'a', meaning: 'gia tốc', unit: 'm/s²', kind: 'Cần tìm' },
  ],
  14: [
    { symbol: 'chiều dương', meaning: 'chiều chọn làm dương trên trục', unit: '—', kind: 'Đã biết' },
    { symbol: 'v, a', meaning: 'dấu của vận tốc và gia tốc', unit: 'm/s, m/s²', kind: 'Cần tìm' },
  ],
  15: [
    { symbol: 'ΣF = Fₕₗ', meaning: 'hợp lực tác dụng lên vật', unit: 'N', kind: 'Đã biết' },
    { symbol: 'v', meaning: 'vận tốc của vật sau đó', unit: 'm/s', kind: 'Cần tìm' },
  ],
  16: [
    { symbol: 'T', meaning: 'lực căng của dây', unit: 'N', kind: 'Đã biết' },
    { symbol: 'hướng của T', meaning: 'phương và chiều lực căng', unit: '—', kind: 'Cần tìm' },
  ],
  17: [
    { symbol: 'm', meaning: 'khối lượng ô tô', unit: 'kg', kind: 'Đã biết' },
    { symbol: 'v₀', meaning: 'tốc độ ban đầu', unit: 'km/h', kind: 'Đã biết' },
    { symbol: '|a|', meaning: 'độ lớn gia tốc hãm', unit: 'm/s²', kind: 'Đã biết' },
    { symbol: 't, s, F', meaning: 'thời gian, quãng đường, lực hãm', unit: 's, m, N', kind: 'Cần tìm' },
  ],
  18: [
    { symbol: 'm, g', meaning: 'khối lượng, gia tốc rơi tự do', unit: 'kg, m/s²', kind: 'Đã biết' },
    { symbol: 'F kéo', meaning: 'lực kéo ngang', unit: 'N', kind: 'Đã biết' },
    { symbol: 'P, N', meaning: 'trọng lượng, phản lực của sàn', unit: 'N', kind: 'Cần tìm' },
    { symbol: 'Fₘₛₜ, a', meaning: 'lực ma sát trượt, gia tốc', unit: 'N, m/s²', kind: 'Cần tìm' },
  ],
  19: [
    { symbol: 'v₀ = 0', meaning: 'vận tốc ban đầu (từ nghỉ)', unit: 'm/s', kind: 'Đã biết' },
    { symbol: 'a, t', meaning: 'gia tốc, thời gian', unit: 'm/s², s', kind: 'Đã biết' },
    { symbol: 'v, d', meaning: 'vận tốc và độ dịch chuyển sau t', unit: 'm/s, m', kind: 'Cần tìm' },
  ],
  20: [
    { symbol: 'm, g', meaning: 'khối lượng đèn, gia tốc rơi tự do', unit: 'kg, m/s²', kind: 'Đã biết' },
    { symbol: '30°', meaning: 'góc dây OB so với phương ngang', unit: 'độ', kind: 'Đã biết' },
    { symbol: 'P', meaning: 'trọng lượng của đèn', unit: 'N', kind: 'Cần tìm' },
    { symbol: 'T_A, T_B', meaning: 'lực căng dây OA, dây OB', unit: 'N', kind: 'Cần tìm' },
  ],
}

const guides: Record<number, string> = {
  1: 'Nhìn công thức, chọn đại lượng công thức dùng để tính.',
  2: 'Nhìn từng hình: hình này giống định luật nào?',
  3: 'Nhìn trục và vật mốc: đường đi khác mũi tên dịch chuyển thế nào?',
  4: 'Nhìn từng hình nhỏ rồi chọn Đúng hoặc Sai.',
  5: 'Nhìn trục đông – tây: đoạn đi và đoạn quay lại ngược chiều nhau.',
  6: 'Nhìn hai mũi tên trên sông rồi điền số.',
  7: 'Nhìn đồ thị: đoạn nghiêng và đoạn nằm ngang nói gì về chuyển động?',
  8: 'Mũi tên vận tốc dài dần: xe chạy nhanh dần.',
  9: 'Nhìn thước độ dịch chuyển d dưới đường đi; xe đi thẳng không đổi chiều nên |d| = s. Làm theo khung 5 bước.',
  10: 'Nhìn hai đồng hồ tốc độ: vận tốc đầu và vận tốc sau.',
  11: 'Hai hình riêng: vật bị kéo và vật treo cân bằng.',
  12: 'Hình trái: hai lực vuông góc. Hình phải: vật trượt trên sàn.',
  13: 'Gia tốc nói về vận tốc thay đổi nhanh hay chậm.',
  14: 'Nhìn ô tô đang lùi và phanh chậm dần.',
  15: 'Xe trượt thẳng đều trên mặt băng.',
  16: 'Nhìn sợi dây treo vật và mũi tên lực căng.',
  17: 'Nhìn vệt phanh tới điểm dừng, đổi đơn vị trước khi tính.',
  18: 'Nhìn đủ bốn lực trên vật: trọng lượng, phản lực, lực kéo, ma sát.',
  19: 'Xe ở vạch xuất phát, làm theo khung 5 bước.',
  20: 'Nhìn nút O: dây OA nằm ngang, dây OB nghiêng 30°.',
}

// Nhãn gợi ý chỉ hiện khi luyện tập (ở Kiểm tra gỡ với các câu trong HIDE_HINT_IN_TEST)
const hintLabels: Record<number, string> = {
  3: 's là quãng đường: vô hướng, không âm · d là độ dịch chuyển: vectơ, có hướng · |d| = s chỉ khi đi thẳng không đổi chiều',
  4: 'Hợp lực bằng 0 · Lực căng dọc theo dây',
  6: 'Xuôi dòng: hai mũi tên cùng chiều',
  7: 'Độ dốc Δd/Δt là vận tốc',
  10: 'Đề không cho thời gian',
  14: 'v sang trái (âm), a sang phải (dương)',
  15: 'Hợp lực bằng 0',
  16: 'Lực căng dọc theo dây',
  18: 'Kéo nhẹ: thẳng đều · Kéo mạnh hơn: tăng tốc',
  20: 'Thành phần nét đứt của T_B (chỉ khi luyện tập)',
}

function Arrow({ x1, y1, x2, y2, color, label, dashed }: {
  x1: number; y1: number; x2: number; y2: number; color: string; label?: string; dashed?: boolean
}) {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const head = 9
  const hx1 = x2 - head * Math.cos(angle - 0.45)
  const hy1 = y2 - head * Math.sin(angle - 0.45)
  const hx2 = x2 - head * Math.cos(angle + 0.45)
  const hy2 = y2 - head * Math.sin(angle + 0.45)
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={3}
        strokeDasharray={dashed ? '6 4' : undefined} strokeLinecap="round" />
      <polygon points={`${x2},${y2} ${hx1},${hy1} ${hx2},${hy2}`} fill={color} />
      {label && <text x={x2 + 4} y={y2 - 6} fontSize={13} fontWeight={700} fill={color}>{label}</text>}
    </g>
  )
}

function Car({ x, y, flip }: { x: number; y: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) ${flip ? 'scale(-1 1)' : ''}`}>
      <rect x={-34} y={-16} width={68} height={18} rx={6} fill="#dbeafe" stroke={INK} strokeWidth={2} />
      <path d="M-20 -16 L-10 -30 L16 -30 L26 -16" fill="#bfdbfe" stroke={INK} strokeWidth={2} />
      <circle cx={-20} cy={4} r={7} fill={INK} />
      <circle cx={20} cy={4} r={7} fill={INK} />
    </g>
  )
}

function Block({ x, y, w = 54, h = 36 }: { x: number; y: number; w?: number; h?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={5} fill="#fef3c7" stroke={INK} strokeWidth={2} />
}

function Ground({ y = 128 }: { y?: number }) {
  return (
    <g>
      <line x1={16} y1={y} x2={344} y2={y} stroke={INK} strokeWidth={3} />
      {[40, 90, 140, 190, 240, 290].map((x) => (
        <line key={x} x1={x} y1={y} x2={x - 10} y2={y + 10} stroke={GREY} strokeWidth={2} />
      ))}
    </g>
  )
}

function Speedo({ cx, cy, value }: { cx: number; cy: number; value: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={34} fill="#fff" stroke={INK} strokeWidth={2} />
      <line x1={cx} y1={cy} x2={cx + 20} y2={cy - 18} stroke={BLUE} strokeWidth={3} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={4} fill={INK} />
      <text x={cx} y={cy + 52} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>{value}</text>
    </g>
  )
}

function Figure({ id, practice }: { id: number; practice: boolean }) {
  const hint = practice || !HIDE_HINT_IN_TEST.has(id)
  switch (id) {
    case 1:
      return (
        <g>
          {['v', 'd', 'ΣF = Fₕₗ', 'T'].map((s, i) => (
            <g key={s}>
              <rect x={24 + i * 84} y={42} width={72} height={64} rx={10} fill="#eef2fb" stroke="#5442a4" strokeWidth={2} />
              <text x={60 + i * 84} y={82} textAnchor="middle" fontSize={24} fontWeight={800} fill="#5442a4">{s}</text>
            </g>
          ))}
          <text x={180} y={136} textAnchor="middle" fontSize={13} fill={GREY}>Thẻ công thức lớn — chọn đại lượng cần tính</text>
        </g>
      )
    case 2:
      return (
        <g>
          <Car x={58} y={92} />
          <Arrow x1={96} y1={70} x2={140} y2={70} color={BLUE} label="v" />
          <Block x={176} y={78} w={44} h={34} />
          <Arrow x1={140} y1={95} x2={172} y2={95} color={RED} label="F" />
          <line x1={292} y1={22} x2={292} y2={72} stroke={INK} strokeWidth={2} />
          <circle cx={292} cy={88} r={15} fill="#fef3c7" stroke={INK} strokeWidth={2} />
          <text x={292} y={136} textAnchor="middle" fontSize={13} fill={GREY}>đèn treo</text>
          <text x={58} y={136} textAnchor="middle" fontSize={13} fill={GREY}>xe thẳng đều</text>
          <text x={198} y={136} textAnchor="middle" fontSize={13} fill={GREY}>đẩy vật</text>
          <Ground y={116} />
        </g>
      )
    case 3:
      return (
        <g>
          <Arrow x1={36} y1={124} x2={330} y2={124} color={GREY} label="trục" />
          <circle cx={60} cy={124} r={6} fill={INK} />
          <text x={60} y={146} textAnchor="middle" fontSize={13} fill={INK}>vật mốc</text>
          <polyline points="60,112 150,52 230,96 300,44" fill="none" stroke={ORANGE} strokeWidth={3} strokeDasharray="7 5" />
          <text x={150} y={40} fontSize={13} fontWeight={700} fill={ORANGE}>đường đi</text>
          <Arrow x1={60} y1={112} x2={300} y2={44} color={BLUE} label="dịch chuyển" />
          <circle cx={316} cy={38} r={17} fill="#fff" stroke={INK} strokeWidth={2} />
          <line x1={316} y1={38} x2={316} y2={27} stroke={INK} strokeWidth={2} />
          <line x1={316} y1={38} x2={324} y2={42} stroke={INK} strokeWidth={2} />
        </g>
      )
    case 4:
      return (
        <g>
          <Speedo cx={62} cy={66} value="v tăng" />
          <Arrow x1={140} y1={52} x2={196} y2={52} color={BLUE} label="v" />
          <Arrow x1={196} y1={86} x2={140} y2={86} color={RED} label="a" />
          <Block x={238} y={52} w={44} h={34} />
          <Arrow x1={260} y1={52} x2={260} y2={22} color={RED} label="T" />
          <Arrow x1={260} y1={86} x2={260} y2={116} color={RED} label="P" />
          {hint && <text x={180} y={146} textAnchor="middle" fontSize={13} fill={GREY}>hợp lực bằng 0 · lực căng dọc dây</text>}
        </g>
      )
    case 5:
      return (
        <g>
          <Arrow x1={30} y1={118} x2={332} y2={118} color={GREY} />
          <text x={322} y={106} fontSize={13} fontWeight={700} fill={INK}>đông (+)</text>
          <text x={30} y={106} fontSize={13} fontWeight={700} fill={INK}>tây</text>
          <circle cx={52} cy={118} r={6} fill={INK} />
          <text x={52} y={142} textAnchor="middle" fontSize={13} fill={INK}>điểm đầu</text>
          <Arrow x1={52} y1={78} x2={300} y2={78} color={BLUE} label="100 m" />
          <Arrow x1={300} y1={46} x2={250} y2={46} color={ORANGE} label="20 m" />
          <circle cx={250} cy={118} r={6} fill={GREEN} />
          <text x={250} y={142} textAnchor="middle" fontSize={13} fill={GREEN}>điểm cuối</text>
          <line x1={300} y1={52} x2={300} y2={112} stroke={GREY} strokeDasharray="4 4" />
          <line x1={250} y1={52} x2={250} y2={112} stroke={GREY} strokeDasharray="4 4" />
        </g>
      )
    case 6:
      return (
        <g>
          <rect x={16} y={78} width={328} height={58} rx={10} fill="#dbeafe" />
          {[46, 120, 200, 280].map((x) => (
            <path key={x} d={`M${x} 118 q12 -8 24 0 q12 8 24 0`} fill="none" stroke={BLUE} strokeWidth={2} />
          ))}
          <path d="M96 92 L196 92 L176 112 L116 112 Z" fill="#fff" stroke={INK} strokeWidth={2} />
          <rect x={132} y={72} width={34} height={20} rx={4} fill="#fef3c7" stroke={INK} strokeWidth={2} />
          <text x={146} y={132} textAnchor="middle" fontSize={13} fill={INK}>ca nô</text>
          <Arrow x1={196} y1={66} x2={286} y2={66} color={BLUE} label="5 m/s" />
          <Arrow x1={220} y1={126} x2={304} y2={126} color={BLUE} label="3 m/s" />
          <line x1={40} y1={150} x2={320} y2={150} stroke={GREY} strokeWidth={2} />
          <text x={180} y={146} textAnchor="middle" fontSize={13} fill={GREY}>đoạn sông 240 m</text>
          {hint && <text x={180} y={30} textAnchor="middle" fontSize={14} fontWeight={700} fill={BLUE}>Xuôi dòng: hai mũi tên cùng chiều</text>}
        </g>
      )
    case 7:
      return (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <line key={`v${i}`} x1={60 + i * 66} y1={18} x2={60 + i * 66} y2={126} stroke="#e2e8f0" strokeWidth={1} />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <line key={`h${i}`} x1={60} y1={126 - i * 36} x2={330} y2={126 - i * 36} stroke="#e2e8f0" strokeWidth={1} />
          ))}
          <Arrow x1={60} y1={126} x2={332} y2={126} color={GREY} label="t (s)" />
          <Arrow x1={60} y1={126} x2={60} y2={14} color={GREY} label="d (m)" />
          <polyline points="60,102 258,30 330,30" fill="none" stroke={BLUE} strokeWidth={4} strokeLinecap="round" />
          <circle cx={60} cy={102} r={5} fill={BLUE} />
          <circle cx={258} cy={30} r={5} fill={BLUE} />
          <text x={66} y={96} fontSize={13} fill={INK}>(0; 10)</text>
          <text x={232} y={20} fontSize={13} fill={INK}>(6; 40)</text>
          <text x={300} y={20} fontSize={13} fill={INK}>9 s</text>
          {hint && (
            <g>
              <line x1={60} y1={102} x2={258} y2={102} stroke={GREEN} strokeDasharray="5 4" strokeWidth={2} />
              <line x1={258} y1={102} x2={258} y2={30} stroke={GREEN} strokeDasharray="5 4" strokeWidth={2} />
              <text x={150} y={118} fontSize={13} fontWeight={700} fill={GREEN}>Δt</text>
              <text x={264} y={70} fontSize={13} fontWeight={700} fill={GREEN}>Δd</text>
            </g>
          )}
        </g>
      )
    case 8:
    case 19:
      return (
        <g>
          <Ground y={122} />
          <Car x={66} y={110} />
          <text x={66} y={146} textAnchor="middle" fontSize={13} fill={GREY}>v₀ = 0</text>
          <Car x={180} y={110} />
          <Arrow x1={216} y1={92} x2={248} y2={92} color={BLUE} label="v" />
          <Car x={286} y={110} />
          <Arrow x1={322} y1={92} x2={344} y2={92} color={BLUE} />
          {id === 19 && (
            <g>
              <line x1={40} y1={140} x2={320} y2={140} stroke={GREEN} strokeWidth={3} />
              {[40, 110, 180, 250, 320].map((x) => (
                <line key={x} x1={x} y1={134} x2={x} y2={146} stroke={GREEN} strokeWidth={2} />
              ))}
              <text x={180} y={30} textAnchor="middle" fontSize={13} fontWeight={700} fill={GREEN}>thước độ dịch chuyển d</text>
              <Arrow x1={120} y1={52} x2={180} y2={52} color={RED} label="a" />
            </g>
          )}
          {id === 8 && <text x={180} y={34} textAnchor="middle" fontSize={13} fill={GREY}>mũi tên vận tốc dài dần theo thời gian</text>}
        </g>
      )
    case 9:
      return (
        <g>
          <Ground y={104} />
          <Car x={80} y={92} />
          <Arrow x1={118} y1={74} x2={190} y2={74} color={BLUE} label="v" />
          <line x1={46} y1={124} x2={314} y2={124} stroke={GREEN} strokeWidth={3} />
          {[46, 113, 180, 247, 314].map((x) => (
            <line key={x} x1={x} y1={118} x2={x} y2={130} stroke={GREEN} strokeWidth={2} />
          ))}
          <text x={180} y={148} textAnchor="middle" fontSize={13} fontWeight={700} fill={GREEN}>thước độ dịch chuyển d</text>
          {['Tóm tắt', 'Công thức', 'Thay số'].map((s, i) => (
            <g key={s}>
              <rect x={196 + i * 50} y={18} width={46} height={30} rx={7} fill="#eef2fb" stroke="#5442a4" />
              <text x={219 + i * 50} y={38} textAnchor="middle" fontSize={10} fill="#5442a4">{s}</text>
            </g>
          ))}
        </g>
      )
    case 10:
      return (
        <g>
          <Speedo cx={96} cy={72} value="v₀ = 6 m/s" />
          <Arrow x1={142} y1={72} x2={208} y2={72} color={RED} label="a" />
          <Speedo cx={264} cy={72} value="v = 14 m/s" />
          {hint && (
            <g>
              <circle cx={180} cy={126} r={15} fill="#fff" stroke={ORANGE} strokeWidth={2} />
              <text x={180} y={132} textAnchor="middle" fontSize={15} fontWeight={800} fill={ORANGE}>t?</text>
              <line x1={168} y1={138} x2={192} y2={114} stroke={ORANGE} strokeWidth={3} />
            </g>
          )}
        </g>
      )
    case 11:
      return (
        <g>
          <Ground y={126} />
          <Block x={52} y={90} />
          <Arrow x1={106} y1={108} x2={162} y2={108} color={RED} label="ΣF = Fₕₗ" />
          <Arrow x1={106} y1={78} x2={146} y2={78} color={BLUE} label="a" />
          <text x={86} y={148} textAnchor="middle" fontSize={13} fill={GREY}>vật bị kéo</text>
          <line x1={262} y1={18} x2={262} y2={72} stroke={INK} strokeWidth={2} />
          <Block x={236} y={72} w={52} h={36} />
          <Arrow x1={262} y1={72} x2={262} y2={38} color={RED} label="T" />
          <Arrow x1={262} y1={108} x2={262} y2={140} color={RED} label="P" />
          <text x={262} y={156} textAnchor="middle" fontSize={13} fill={GREY}>vật treo cân bằng</text>
        </g>
      )
    case 12:
      return (
        <g>
          <circle cx={66} cy={116} r={6} fill={INK} />
          <Arrow x1={66} y1={116} x2={126} y2={116} color={RED} label="5 N" />
          <Arrow x1={66} y1={116} x2={66} y2={34} color={RED} label="12 N" />
          <Arrow x1={66} y1={116} x2={126} y2={34} color={RED} label="F" dashed />
          <line x1={126} y1={116} x2={126} y2={34} stroke={GREY} strokeDasharray="4 4" />
          <line x1={66} y1={34} x2={126} y2={34} stroke={GREY} strokeDasharray="4 4" />
          <text x={96} y={142} textAnchor="middle" fontSize={13} fill={GREY}>hai lực vuông góc</text>
          <Ground y={126} />
          <Block x={216} y={90} />
          <Arrow x1={243} y1={90} x2={243} y2={56} color={RED} label="N" />
          <Arrow x1={243} y1={126} x2={243} y2={150} color={RED} label="P" />
          <Arrow x1={270} y1={108} x2={322} y2={108} color={BLUE} label="trượt" />
          <Arrow x1={216} y1={118} x2={172} y2={118} color={ORANGE} label="Fₘₛₜ" />
        </g>
      )
    case 13:
      return (
        <g>
          <Speedo cx={96} cy={74} value="v lúc đầu" />
          <Arrow x1={142} y1={74} x2={208} y2={74} color={BLUE} label="Δv" />
          <Speedo cx={264} cy={74} value="v lúc sau" />
          <text x={180} y={146} textAnchor="middle" fontSize={13} fill={GREY}>vận tốc thay đổi trong khoảng thời gian Δt</text>
        </g>
      )
    case 14:
      return (
        <g>
          <Ground y={124} />
          <Car x={190} y={112} flip />
          <text x={190} y={148} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>ô tô lùi, đang phanh</text>
          {hint ? (
            <g>
              <Arrow x1={30} y1={34} x2={330} y2={34} color={GREY} label="chiều dương" />
              <Arrow x1={150} y1={70} x2={78} y2={70} color={BLUE} label="v" />
              <Arrow x1={228} y1={70} x2={300} y2={70} color={RED} label="a" />
            </g>
          ) : (
            <Arrow x1={150} y1={76} x2={92} y2={76} color={BLUE} label="lùi" />
          )}
        </g>
      )
    case 15:
      return (
        <g>
          <rect x={16} y={116} width={328} height={18} rx={8} fill="#dbeafe" />
          <text x={180} y={150} textAnchor="middle" fontSize={13} fill={GREY}>mặt băng</text>
          {[70, 170, 270].map((x) => (
            <g key={x}>
              <Car x={x} y={104} />
              <Arrow x1={x + 38} y1={84} x2={x + 72} y2={84} color={BLUE} label="v" />
            </g>
          ))}
          {hint && <text x={180} y={34} textAnchor="middle" fontSize={14} fontWeight={700} fill={RED}>Hợp lực bằng 0</text>}
        </g>
      )
    case 16:
      return (
        <g>
          <line x1={150} y1={16} x2={150} y2={84} stroke={INK} strokeWidth={3} />
          <Block x={122} y={84} w={56} h={38} />
          <Arrow x1={150} y1={84} x2={150} y2={40} color={RED} label="T" />
          <Arrow x1={150} y1={122} x2={150} y2={150} color={RED} label="P" />
          {hint && (
            <g>
              <circle cx={268} cy={66} r={40} fill="#fff7ed" stroke={ORANGE} strokeWidth={2} strokeDasharray="5 4" />
              <line x1={268} y1={34} x2={268} y2={98} stroke={INK} strokeWidth={4} />
              <Arrow x1={268} y1={88} x2={268} y2={44} color={RED} label="T" />
              <text x={268} y={126} textAnchor="middle" fontSize={13} fill={GREY}>phóng to đoạn dây</text>
            </g>
          )}
        </g>
      )
    case 17:
      return (
        <g>
          <Ground y={126} />
          <Arrow x1={26} y1={40} x2={332} y2={40} color={GREY} label="chiều dương" />
          <Car x={104} y={114} />
          <Arrow x1={142} y1={88} x2={216} y2={88} color={BLUE} label="v₀" />
          <line x1={76} y1={130} x2={292} y2={130} stroke={INK} strokeWidth={5} strokeLinecap="round" opacity={0.55} />
          <text x={196} y={150} textAnchor="middle" fontSize={13} fill={GREY}>vệt phanh tới điểm dừng</text>
          <circle cx={300} cy={126} r={6} fill={GREEN} />
          <text x={300} y={110} textAnchor="middle" fontSize={13} fontWeight={700} fill={GREEN}>dừng</text>
          <rect x={236} y={52} width={104} height={34} rx={8} fill="#eef2fb" stroke="#5442a4" />
          <text x={288} y={74} textAnchor="middle" fontSize={13} fill="#5442a4">36 km/h → m/s</text>
        </g>
      )
    case 18:
      return (
        <g>
          <Ground y={128} />
          <Block x={66} y={92} />
          <Arrow x1={93} y1={92} x2={93} y2={56} color={RED} label="N" />
          <Arrow x1={93} y1={128} x2={93} y2={152} color={RED} label="P" />
          <Arrow x1={120} y1={110} x2={168} y2={110} color={RED} label="9 N" />
          <Arrow x1={66} y1={120} x2={28} y2={120} color={ORANGE} label="Fₘₛₜ" />
          <Block x={226} y={92} />
          <Arrow x1={253} y1={92} x2={253} y2={56} color={RED} label="N" />
          <Arrow x1={253} y1={128} x2={253} y2={152} color={RED} label="P" />
          <Arrow x1={280} y1={110} x2={340} y2={110} color={RED} label="18 N" />
          <Arrow x1={226} y1={120} x2={188} y2={120} color={ORANGE} label="Fₘₛₜ" />
          {hint && (
            <g>
              <text x={93} y={30} textAnchor="middle" fontSize={13} fontWeight={700} fill={BLUE}>thẳng đều</text>
              <text x={260} y={30} textAnchor="middle" fontSize={13} fontWeight={700} fill={BLUE}>tăng tốc</text>
            </g>
          )}
        </g>
      )
    case 20:
      return (
        <g>
          <line x1={30} y1={24} x2={340} y2={24} stroke={INK} strokeWidth={4} />
          <text x={60} y={16} fontSize={13} fill={GREY}>trần</text>
          <circle cx={196} cy={76} r={6} fill={INK} />
          <text x={206} y={70} fontSize={14} fontWeight={800} fill={INK}>O</text>
          <line x1={86} y1={76} x2={196} y2={76} stroke={INK} strokeWidth={3} />
          <text x={120} y={66} fontSize={13} fill={INK}>OA ngang</text>
          <line x1={196} y1={76} x2={306} y2={24} stroke={INK} strokeWidth={3} />
          <text x={272} y={44} fontSize={13} fill={INK}>OB · 30°</text>
          <path d="M228 76 A32 32 0 0 0 224 60" fill="none" stroke={GREY} strokeWidth={2} />
          <line x1={196} y1={76} x2={196} y2={104} stroke={INK} strokeWidth={2} />
          <circle cx={196} cy={122} r={17} fill="#fef3c7" stroke={INK} strokeWidth={2} />
          <text x={196} y={128} textAnchor="middle" fontSize={12} fill={INK}>đèn</text>
          <Arrow x1={188} y1={76} x2={122} y2={76} color={RED} label="T_A" />
          <Arrow x1={202} y1={72} x2={262} y2={44} color={RED} label="T_B" />
          <Arrow x1={196} y1={104} x2={196} y2={148} color={RED} label="P" />
          {hint && (
            <g>
              <line x1={262} y1={44} x2={262} y2={76} stroke={RED} strokeDasharray="5 4" strokeWidth={2} />
              <line x1={196} y1={76} x2={262} y2={76} stroke={RED} strokeDasharray="5 4" strokeWidth={2} />
            </g>
          )}
        </g>
      )
    default:
      return null
  }
}

const steps = ['1. Tóm tắt', '2. Công thức', '3. Thay số', '4. Kết quả kèm đơn vị', '5. Kết luận']

export default function QuestionIllustration({ id, practice }: { id: number; practice: boolean }) {
  const showHint = practice || !HIDE_HINT_IN_TEST.has(id)
  const rows = tables[id] ?? []
  // Câu 3: bảng so sánh gần như đáp án điền từ — ở Kiểm tra chỉ giữ tên đại lượng, bỏ nghĩa gợi ý
  const displayRows = !practice && id === 3
    ? rows.map((r) => ({ ...r, meaning: r.symbol === 's' ? 'đại lượng cần phân biệt' : 'đại lượng cần phân biệt' }))
    : rows
  return (
    <figure className="illustration" aria-label={`Hình minh họa Câu ${id}`}>
      <svg viewBox="0 0 360 162" role="img" aria-label={guides[id]}>
        <Figure id={id} practice={practice} />
      </svg>
      <figcaption>
        <span className="illus-guide">Nhìn hình: {guides[id]}</span>
        {practice && hintLabels[id] && <span className="illus-hint">Gợi ý: {hintLabels[id]}</span>}
        {!practice && showHint && hintLabels[id] && HIDE_HINT_IN_TEST.has(id) === false && (
          <span className="illus-hint">{hintLabels[id]}</span>
        )}
        <span className="illus-legend">
          <i className="dot blue" /> xanh dương: chuyển động · <i className="dot red" /> đỏ: lực ·{' '}
          <i className="dot orange" /> cam: ma sát · <i className="dot green" /> xanh lá: kết luận
        </span>
      </figcaption>
      <div className="illus-table-wrap">
        <table className="illus-table">
          <thead>
            <tr><th>Kí hiệu</th><th>Nghĩa</th><th>Đơn vị</th><th>Đã biết / Cần tìm</th></tr>
          </thead>
          <tbody>
            {displayRows.map((r) => (
              <tr key={r.symbol}>
                <td><strong>{r.symbol}</strong></td>
                <td>{r.meaning}</td>
                <td>{r.unit}</td>
                <td><span className={r.kind === 'Đã biết' ? 'tag known' : 'tag need'}>{r.kind}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ol className="steps-frame" aria-label="Khung làm bài 5 bước">
        {steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      {practice
        ? <p className="muted illus-note">Em làm theo 5 bước trên: tóm tắt số đã biết, viết công thức, thay số, ghi kết quả kèm đơn vị, rồi viết câu kết luận.</p>
        : <p className="muted illus-note">Em tự làm theo khung 5 bước, nhớ ghi đơn vị ở kết quả.</p>}
    </figure>
  )
}
