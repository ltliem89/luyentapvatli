export type ItemKind = 'choice' | 'truefalse' | 'text'
export interface Item { id: string; label: string; kind: ItemKind; options: string[]; answer: string; accept?: string[]; hint: string; display?: 'select' | 'buttons'; numeric?: boolean; unit?: string; stepText?: string }
export interface Question { id: number; part: string; title: string; stem: string; items: Item[] }
export interface Exam { code: string; name: string; className: string; visible: boolean; mode: 'practice'|'test'; allowBook: boolean; trackFocus: boolean; maxLeave: number; requireFullscreen: boolean; sessionOpen: boolean; sessionStartedAt?: string; sessionEndsAt?: string; durationMinutes: number; showAnswers: boolean }
export const initialExams: Exam[] = [
 { code:'VL10-CHK1-ONTAP-01', name:'Ôn tập kiểm tra Cuối học kỳ 1 — Vật lí 10', className:'10A', visible:true, mode:'practice', allowBook:true, trackFocus:true, maxLeave:0, requireFullscreen:true, sessionOpen:false, durationMinutes:45, showAnswers:false },
 { code:'VL10-MAU-02', name:'Bài kiểm tra thứ hai (chưa mở cho học sinh)', className:'10A', visible:false, mode:'test', allowBook:false, trackFocus:true, maxLeave:0, requireFullscreen:true, sessionOpen:false, durationMinutes:45, showAnswers:false },
]
const c=(id:string,label:string,options:string[],answer:string,hint:string):Item=>({id,label,kind:'choice',options,answer,hint})
const tf=(id:string,label:string,answer:string,hint:string):Item=>({id,label,kind:'truefalse',options:['Đúng','Sai'],answer,hint})
const q1Options=['a. Trọng lượng của vật','b. Độ lớn lực ma sát trượt','c. Vận tốc sau thời gian t','d. Độ dịch chuyển d sau thời gian t (chỉ khi chuyển động thẳng không đổi chiều thì |d| = s, với s là quãng đường)','e. Độ lớn hợp lực F_hl của hai lực vuông góc','f. Độ dịch chuyển d khi biết v, v₀, a (không biết t)','g. Độ lớn hợp lực ΣF = F_hl gây gia tốc a cho vật khối lượng m','h. Vận tốc trung bình']
const q2Options=['a. Định luật III Newton','b. Điều kiện cân bằng: hợp lực ΣF = F_hl bằng vectơ-không','c. Định luật I Newton (quán tính)','d. Định luật II Newton','e. Khối lượng đặc trưng cho mức quán tính']
// Bộ rút gọn trọng tâm đề thi: 14 câu / 44 ý, trong đó 43 ý chấm điểm
// và 1 ý kết luận bắt buộc chọn, giáo viên đọc riêng.
export const questions: Question[] = [
 {id:1,part:'A. Nhận diện nhanh',title:'Ghép công thức với đại lượng cần tính',stem:'Cột B có 8 đáp án a–h cho 6 ý, có 2 đáp án không dùng. d là độ dịch chuyển, s là quãng đường; |d| = s chỉ khi chuyển động thẳng không đổi chiều. ΣF = F_hl là hợp lực.',items:[
  c('1.1','v = v₀ + a·t — ghép với:',q1Options,q1Options[2],'Nhìn kí hiệu vế trái và đối chiếu đơn vị hai vế.'),
  c('1.2','d = v₀·t + ½·a·t² — ghép với:',q1Options,q1Options[3],'d là độ dịch chuyển, không gọi d là quãng đường.'),
  c('1.3','v² − v₀² = 2·a·d — ghép với:',q1Options,q1Options[5],'Hệ thức này dùng khi đề không cho thời gian.'),
  c('1.4','ΣF = m·a — ghép với:',q1Options,q1Options[6],'ΣF = F_hl là hợp lực gây gia tốc.'),
  c('1.5','Fₘₛₜ = μₜ·N — ghép với:',q1Options,q1Options[1],'μₜ là hệ số ma sát trượt.'),
  c('1.6','F_hl = √(F₁² + F₂²) — ghép với:',q1Options,q1Options[4],'Công thức này chỉ dùng khi hai lực vuông góc.'),
 ]},
 {id:2,part:'A. Nhận diện nhanh',title:'Ghép tình huống với định luật Newton',stem:'Cột B có 5 đáp án a–e cho 4 ý, có 1 đáp án không dùng; mỗi tình huống chỉ ghép với 1 đáp án đúng nhất.',items:[
  c('2.1','Xe đang chạy thẳng đều. Không có hợp lực nào làm thay đổi vận tốc của xe thì xe cứ giữ nguyên vận tốc đó mãi (quán tính). — ghép với:',q2Options,q2Options[2],'Hợp lực bằng 0, vật giữ nguyên trạng thái chuyển động.'),
  c('2.2','Cùng một hợp lực ΣF, gia tốc tính theo a = ΣF/m nên xe nhẹ (m nhỏ) có gia tốc lớn hơn xe nặng (m lớn). — ghép với:',q2Options,q2Options[3],'Liên hệ hợp lực, khối lượng và gia tốc.'),
  c('2.3','Đạp chân vào thành hồ, người bơi bị đẩy về phía trước. — ghép với:',q2Options,q2Options[0],'Tương tác giữa hai vật: chân và thành hồ.'),
  c('2.4','Đèn treo đứng yên, tổng các lực tác dụng lên nút treo bằng 0. — ghép với:',q2Options,q2Options[1],'Vật đứng yên cân bằng khi hợp lực bằng vectơ-không.'),
 ]},
 {id:3,part:'B. Lý thuyết cốt lõi',title:'Hệ quy chiếu — quãng đường — độ dịch chuyển',stem:'Chọn đáp án đúng. s là quãng đường, d là độ dịch chuyển.',items:[
  c('3a','Để xác định vị trí và thời gian chuyển động của một vật, ta cần: vật làm mốc, hệ tọa độ gắn với vật mốc, … và đồng hồ đo thời gian.',['lực tác dụng lên vật','quãng đường đi được','tốc độ của vật','vận tốc ban đầu của vật','gia tốc của vật','mốc thời gian'],'mốc thời gian','Hệ quy chiếu gồm vật mốc, hệ tọa độ, mốc thời gian và đồng hồ.'),
  c('3b','Quãng đường s đi được là đại lượng …, luôn …; độ dịch chuyển d là đại lượng …, cho biết độ dài và hướng thay đổi vị trí.',['vô hướng / không âm / vectơ','vectơ / không âm / vô hướng','vectơ / không âm / vectơ','vectơ / dương / vô hướng','vô hướng / luôn dương / vô hướng','vô hướng / âm / vectơ'],'vô hướng / không âm / vectơ','s vô hướng và không âm; d là vectơ.'),
  c('3c','Tốc độ trung bình tính theo …; vận tốc trung bình tính theo …',['quãng đường / quãng đường','thời gian / quãng đường','độ dịch chuyển / độ dịch chuyển','độ dịch chuyển / quãng đường','quãng đường / độ dịch chuyển','gia tốc / vận tốc'],'quãng đường / độ dịch chuyển','Tốc độ trung bình = s/t; vận tốc trung bình = d/t.'),
 ]},
 {id:4,part:'B. Lý thuyết cốt lõi',title:'Đúng/Sai nhanh: gia tốc — cân bằng — cặp lực và phản lực',stem:'Đọc từng phát biểu, chọn Đúng hoặc Sai.',items:[
  tf('4a','Gia tốc đặc trưng cho sự biến thiên nhanh hay chậm của vận tốc theo thời gian, đơn vị là m/s².','Đúng','Gia tốc gắn với sự thay đổi vận tốc theo thời gian.'),
  tf('4b','Vật chuyển động nhanh dần đều khi gia tốc a và vận tốc v trái dấu nhau.','Sai','Nhanh dần khi a và v cùng dấu; trái dấu là chậm dần.'),
  tf('4c','Chất điểm cân bằng khi hợp lực ΣF = F_hl của các lực tác dụng lên nó bằng vectơ-không.','Đúng','Điều kiện cân bằng: hợp lực bằng vectơ-không.'),
  tf('4d','Cặp lực và phản lực không cân bằng nhau vì chúng đặt vào hai vật khác nhau.','Đúng','Hai lực của cặp tương tác đặt vào hai vật khác nhau.'),
 ]},
 {id:5,part:'C. Bài tập cốt lõi sát đề',title:'Tốc độ trung bình và vận tốc trung bình',stem:'Một học sinh đi thẳng 100 m về phía đông hết 25 s, rồi quay lại đi 20 m về phía tây hết 15 s. Tính tốc độ trung bình và vận tốc trung bình trong cả hành trình.',items:[
  c('5a','Tốc độ trung bình = s/t = ? (m/s)',['2 m/s','2,5 m/s','3 m/s','4,8 m/s','6 m/s','8 m/s'],'3 m/s','s = 100 + 20 = 120 m; t = 40 s; tốc độ trung bình = s/t.'),
  c('5b','Vận tốc trung bình = d/t = ? (m/s, hướng về phía đông)',['3 m/s','20 m/s','1 m/s','4 m/s','2 m/s','-2 m/s'],'2 m/s','d = +100 − 20 = 80 m về phía đông; vận tốc trung bình = d/t.'),
 ]},
 {id:6,part:'C. Bài tập cốt lõi sát đề',title:'Vận tốc từ đồ thị độ dịch chuyển – thời gian',stem:'Đồ thị d–t gồm đoạn thẳng từ điểm (0 s; 10 m) đến điểm (6 s; 40 m), sau đó là đoạn nằm ngang từ 6 s đến 9 s.',items:[
  c('6a','Vận tốc trong 6 giây đầu v = (40 − 10)/(6 − 0) = ? (m/s)',['1,7 m/s','3,3 m/s','4,4 m/s','5 m/s','6,7 m/s','30 m/s'],'5 m/s','Độ dốc Δd/Δt là vận tốc.'),
  c('6b','Từ 6 s đến 9 s, vật chuyển động thế nào?',['Nhanh dần đều','Chuyển động nhanh dần rồi chậm dần','Quay lại vị trí ban đầu','Thẳng đều với vận tốc 5 m/s','Chậm dần đều','Đứng yên'],'Đứng yên','Đồ thị d–t nằm ngang: độ dịch chuyển không đổi.'),
 ]},
 {id:7,part:'C. Bài tập cốt lõi sát đề',title:'Xe máy khởi hành từ trạng thái nghỉ, chuyển động thẳng nhanh dần đều với a = 1,5 m/s² trong 8 s',stem:'Vật chuyển động thẳng không đổi chiều nên |d| = s, với d là độ dịch chuyển và s là quãng đường đi được.',items:[
  c('7a','Vận tốc sau 8 s: v = v₀ + a·t = 0 + 1,5 × 8 = ? (m/s)',['5,3 m/s','6 m/s','9,5 m/s','10,5 m/s','12 m/s','24 m/s'],'12 m/s','Mỗi giây vận tốc tăng thêm a.'),
  c('7b','Độ dịch chuyển sau 8 s: d = v₀·t + ½·a·t² = 0 + ½ × 1,5 × 8² = ? (m)',['12 m','24 m','36 m','48 m','64 m','96 m'],'48 m','Kiểm tra bằng vận tốc trung bình ((0+12)/2) × 8.'),
 ]},
 {id:8,part:'C. Bài tập cốt lõi sát đề',title:'Hệ thức độc lập thời gian',stem:'Vật chuyển động thẳng nhanh dần đều, vận tốc tăng từ 6 m/s lên 14 m/s với gia tốc 2 m/s². Tính độ dịch chuyển d (đề không cho thời gian). Vật chuyển động thẳng không đổi chiều nên |d| = s.',items:[
  c('8a','Đề không cho thời gian t nên dùng hệ thức nào?',['P = m·g','v = v₀ + a·t','v² − v₀² = 2·a·d','ΣF = m·a','d = v₀·t + ½·a·t²','F_hl = √(F₁² + F₂²)'],'v² − v₀² = 2·a·d','Không cho thời gian thì dùng hệ thức độc lập thời gian.'),
  c('8b','Độ dịch chuyển d = (14² − 6²)/(2 × 2) = ? (m)',['2 m','4 m','20 m','40 m','58 m','80 m'],'40 m','Nhớ bình phương vận tốc và hệ số 2.'),
 ]},
 {id:9,part:'C. Bài tập cốt lõi sát đề',title:'Định luật II Newton — trọng lượng — lực căng',stem:'a) Lực không đổi tác dụng lên vật 6 kg làm vật chuyển động với gia tốc 2,5 m/s². Tính độ lớn của lực. b) Vật 7 kg treo đứng yên cân bằng, g = 10 m/s². Tính trọng lượng và lực căng của dây treo.',items:[
  c('9a','Hợp lực ΣF = F_hl = m·a = 6 × 2,5 = ? (N)',['2,4 N','3,5 N','8,5 N','15 N','30 N','60 N'],'15 N','ΣF = F_hl = m·a.'),
  c('9b','Vật treo cân bằng nên lực căng T = P = m·g = 7 × 10 = ? (N)',['0 N','7 N','17 N','35 N','70 N','140 N'],'70 N','Khối lượng đo bằng kg, trọng lượng P = m·g đo bằng N.'),
 ]},
 {id:10,part:'C. Bài tập cốt lõi sát đề',title:'Hợp lực hai lực vuông góc — lực ma sát trượt',stem:'a) Hai lực đồng quy F₁ = 5 N và F₂ = 12 N vuông góc với nhau. Tính độ lớn hợp lực F_hl. b) Vật 10 kg trượt trên mặt sàn nằm ngang, hệ số ma sát trượt μₜ = 0,2, g = 10 m/s². Tính lực ma sát trượt.',items:[
  c('10a','Hợp lực hai lực vuông góc F_hl = √(5² + 12²) = ? (N)',['7 N','8,5 N','12 N','13 N','17 N','60 N'],'13 N','Hai lực vuông góc dùng Pythagore, nhớ bộ ba 5–12–13.'),
  c('10b','Lực ma sát trượt Fₘₛₜ = μₜ·m·g = 0,2 × 10 × 10 = ? (N)',['2 N','10 N','20 N','40 N','50 N','100 N'],'20 N','Trên sàn ngang N = P = m·g, rồi Fₘₛₜ = μₜ·N.'),
 ]},
 {id:11,part:'D. Trắc nghiệm tình huống',title:'Trắc nghiệm tình huống sát đề',stem:'Mỗi ý có 6 đáp án, chọn 1 đáp án đúng nhất. Nhìn bốn hình nhỏ 11.1–11.4 trước khi chọn.',items:[
  c('11.1','Gia tốc là đại lượng đặc trưng cho',['tốc độ của vật tại một thời điểm.','sự thay đổi vị trí của vật theo thời gian.','sự biến thiên nhanh hay chậm của vận tốc theo thời gian.','sự nhanh hay chậm của chuyển động.','vị trí ban đầu và vị trí kết thúc của vật.','quãng đường vật đi được trong một đơn vị thời gian.'],'sự biến thiên nhanh hay chậm của vận tốc theo thời gian.','Gia tốc gắn với biến thiên vận tốc theo thời gian.'),
  c('11.2','Ô tô đang lùi theo chiều âm của trục tọa độ thì người lái hãm phanh, xe chậm dần đều. Trong giai đoạn xe còn chuyển động, dấu của gia tốc a và vận tốc v là',['a > 0 và v < 0.','a < 0 và v > 0.','a > 0 và v > 0.','a < 0 và v < 0.','a = 0 và v < 0.','a > 0 và v = 0.'],'a > 0 và v < 0.','Xe lùi v < 0; hãm phanh chậm dần nên a trái dấu v.'),
  c('11.3','Xe trượt đang chuyển động thẳng đều trên mặt băng nhẵn, hợp lực ΣF = F_hl tác dụng lên xe bằng 0. Xe sẽ',['chuyển động chậm dần nếu không có lực đẩy.','dừng lại ngay lập tức.','tiếp tục chuyển động thẳng đều với vận tốc không đổi.','đổi hướng chuyển động nhưng giữ nguyên tốc độ.','chuyển động nhanh dần theo hướng ban đầu.','chuyển động chậm dần rồi dừng lại.'],'tiếp tục chuyển động thẳng đều với vận tốc không đổi.','Hợp lực bằng 0 thì vận tốc không đổi.'),
  c('11.4','Treo vật nặng bằng sợi dây nhẹ, không dãn đang căng. Phát biểu đúng về lực căng dây là',['Lực căng chỉ tác dụng lên vật treo, không tác dụng lên điểm treo.','Lực căng chỉ xuất hiện khi dây bị chùng.','Lực căng lớn nhất ở đầu trên, nhỏ nhất ở đầu dưới của dây.','Lực căng có phương vuông góc với sợi dây.','Lực căng có phương dọc theo sợi dây và có độ lớn bằng nhau tại mọi điểm trên dây.','Lực căng có độ lớn bằng trọng lượng của dây.'],'Lực căng có phương dọc theo sợi dây và có độ lớn bằng nhau tại mọi điểm trên dây.','Dây nhẹ, không dãn: lực căng dọc theo dây.'),
 ]},
 {id:12,part:'E. Gần đề thi',title:'Đúng/Sai: ô tô hãm phanh',stem:'Ô tô khối lượng 800 kg đang chuyển động thẳng đều với tốc độ 36 km/h thì hãm phanh, chậm dần đều với gia tốc có độ lớn 2,5 m/s² cho đến khi dừng hẳn. Chọn chiều dương là chiều chuyển động, a = −2,5 m/s².',items:[
  tf('12a','Tốc độ ban đầu của ô tô là 10 m/s.','Đúng','Đổi km/h sang m/s bằng cách chia 3,6.'),
  tf('12b','Thời gian hãm phanh đến khi dừng hẳn là 4 s.','Đúng','t = (0 − 10)/(−2,5).'),
  tf('12c','Quãng đường ô tô đi thêm đến khi dừng hẳn là 40 m.','Sai','Quãng đường hãm là 20 m.'),
  tf('12d','Độ lớn hợp lực hãm F_hl tác dụng lên ô tô là 2 000 N.','Đúng','F = m·|a| = 800 × 2,5.'),
 ]},
 {id:13,part:'E. Gần đề thi',title:'Đúng/Sai: kéo vật trên mặt sàn có ma sát',stem:'Vật khối lượng 3 kg nằm trên mặt sàn nằm ngang. Kéo vật bằng lực nằm ngang F = 9 N thì vật chuyển động thẳng đều. Lấy g = 10 m/s².',items:[
  tf('13a','Trọng lượng của vật là 30 N và phản lực của sàn cũng là 30 N.','Đúng','P = N = m·g trên sàn ngang.'),
  tf('13b','Lực ma sát trượt tác dụng lên vật có độ lớn 9 N.','Đúng','Thẳng đều nên hợp lực bằng 0, lực kéo bằng ma sát.'),
  tf('13c','Nếu tăng lực kéo lên 18 N, vật nhanh dần đều với gia tốc 3 m/s².','Đúng','a = (18 − 9)/3.'),
  tf('13d','Lực kéo F và trọng lực P là cặp lực và phản lực theo Định luật III Newton.','Sai','Cặp lực và phản lực phải đặt vào hai vật khác nhau.'),
 ]},
 {id:14,part:'E. Gần đề thi',title:'Tự luận khung ngắn: vật treo cân bằng bằng hai sợi dây',stem:'Đèn khối lượng m = 2,5 kg treo cân bằng nhờ dây OA nằm ngang và dây OB nghiêng 30° so với trần nhà nằm ngang; đèn nối vào nút O bằng đoạn dây thẳng đứng ngắn. Kí hiệu T_A là lực căng của dây OA, T_B là lực căng của dây OB. Lấy g = 10 m/s². Khung trình bày ngắn: Tóm tắt → phân tích lực → điều kiện cân bằng → kết quả kèm đơn vị → kết luận.',items:[
  c('14a','Thành phần đứng của T_B cân bằng trọng lượng: T_B = P/sin(30°) = 25/0,5 = ? (N)',['12,5 N','25 N','28,9 N','43,3 N','50 N','86,6 N'],'50 N','P = 25 N; T_B·sin(30°) = P.'),
  c('14b','T_A = T_B·cos(30°) = 50 × (√3/2) ≈ ? (N, làm tròn một chữ số thập phân)',['25 N','28,9 N','43,3 N','50 N','57,7 N','86,6 N'],'43,3 N','Thành phần ngang của T_B cân bằng T_A.'),
  {id:'14c',label:'Kết luận (bắt buộc chọn trước khi nộp): Kéo/chạm chọn câu kết luận trình bày đúng và đầy đủ nhất:',kind:'text',options:['Vậy trọng lượng của đèn là 25 N nên hai dây cùng chịu lực 25 N.','Vậy lực căng của dây OB là 50 N và của dây OA là 43,3 N.','Vậy lực căng là 50 và 43,3.','Vậy lực căng của dây OB là 43,3 N và của dây OA là 50 N.','Vậy lực căng của dây OB là 50 N.','Vậy lực căng của dây OA là 43,3 N.'],answer:'Vậy lực căng của dây OB là 50 N và của dây OA là 43,3 N.',hint:'Câu kết luận bắt buộc chọn trước khi nộp. Câu này không tính điểm ý; giáo viên xem cách trình bày của em.'},
 ]},
]
export const totalItems = questions.reduce((sum,q)=>sum+q.items.length,0)
export const conclusionItemId = '14c'

export interface ClassStudent { id: string; name: string; order: number }
// Danh sách lớp 10A theo thứ tự sổ điểm để bảng giáo viên hiện đủ đã nộp/chưa nộp.
// Chỉ tên + ID học sinh, không chứa mật khẩu.
export const classRoster: ClassStudent[] = [
 ['10A2627LEVANQUOCAN','Lê Văn Quốc An'],['10A2627NGOQUOCAN','Ngô Quốc An'],
 ['10A2627BAO','Đồng Gia Bảo'],['10A2627BANG','Nguyễn Khánh Băng'],
 ['10A2627CHAU','Nguyễn Ngọc Châu'],['10A2627DUY','Đào Nhựt Duy'],
 ['10A2627DOAN','Hồ Mạnh Đoàn'],['10A2627DONG','Phùng Hiểu Đông'],
 ['10A2627GIAHAN','Đặng Gia Hân'],['10A2627MINHHAN','Trần Thị Minh Hân'],
 ['10A2627KHANG','Lê Vĩnh Khang'],['10A2627KHOI','Nguyễn Đăng Khôi'],
 ['10A2627THANHLOC','Đỗ Thanh Lộc'],['10A2627TANLOC','Lê Tấn Lộc'],
 ['10A2627MINH','Nguyễn Gia Minh'],['10A2627MY','Lê Tuyết Mỵ'],
 ['10A2627NGAN','Nguyễn Ngọc Ngân'],['10A2627NGHI','Lê Quang Nghị'],
 ['10A2627QUOCNHAN','Lý Quốc Nhân'],['10A2627HOANGNHAN','Nguyễn Huỳnh Hoàng Nhân'],
 ['10A2627OANH','Mã Kim Oanh'],['10A2627PHUC','Nguyễn Thanh Phúc'],
 ['10A2627PHUNG','Nguyễn Kim Phụng'],['10A2627TAN','Trang Hữu Tấn'],
 ['10A2627THAM','Trần Hồng Thắm'],['10A2627THINH','Trần Phước Thịnh'],
 ['10A2627TRIET','Trần Nguyễn Minh Triết'],['10A2627TRONG','Trương Hiếu Trọng'],
 ['10A2627TUAN','Nguyễn Tuấn'],['10A2627THAOVY','Nguyễn Thị Thảo Vy'],
 ['10A2627TUONGVY','Võ Lê Tường Vy'],['10A2627XUYEN','Huỳnh Tấn Xuyên'],
].map(([id,name],index)=>({id,name,order:index+1}))
export const demoStudentIds = ['demo123','hs-mau-01','hs-mau-02','hs-mau-03']

export const totalGraded = questions.reduce((sum,q)=>sum+q.items.filter(i=>i.kind!=='text').length,0)
export const teacherId = 'liemlt2'
// Mật khẩu giáo viên MẪU/DEMO, chỉ dùng khi máy chủ chưa nối xác thực giáo viên
// (chưa đặt TEACHER_PASSWORD_HASH + AUTH_SECRET trên Vercel). Đây không phải mật khẩu thật:
// ai đọc mã nguồn cũng thấy, nên trước khi dùng thật phải đặt biến máy chủ để máy chủ kiểm tra.
export const teacherSamplePassword = 'matkhau-mau-giao-vien'
export interface SampleStudent { id: string; name: string; password: string }
// Chỉ tài khoản mẫu/demo. Mật khẩu thật không nằm trong mã nguồn; khi nối máy chủ,
// xác thực qua /api/auth bằng biến môi trường phía máy chủ.
export const sampleStudents: SampleStudent[] = [
 { id:'demo123', name:'Học sinh demo', password:'matkhau-mau-demo' },
 { id:'HS-MAU-01', name:'Học sinh mẫu 1', password:'matkhau-mau-1' },
 { id:'HS-MAU-02', name:'Học sinh mẫu 2', password:'matkhau-mau-2' },
 { id:'HS-MAU-03', name:'Học sinh mẫu 3', password:'matkhau-mau-3' },
]
