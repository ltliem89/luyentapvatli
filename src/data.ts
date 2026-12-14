export type ItemKind = 'choice' | 'truefalse' | 'text'
export interface Item { id: string; label: string; kind: ItemKind; options?: string[]; answer: string; accept?: string[]; hint: string; display?: 'select' | 'buttons' }
export interface Question { id: number; part: string; title: string; stem: string; items: Item[] }
export interface Exam { code: string; name: string; className: string; visible: boolean; mode: 'practice'|'test'; allowBook: boolean; trackFocus: boolean; maxLeave: number; requireFullscreen: boolean; sessionOpen: boolean; sessionStartedAt?: string; sessionEndsAt?: string; durationMinutes: number; showAnswers: boolean }
export const initialExams: Exam[] = [
 { code:'VL10-CHK1-ONTAP-01', name:'Ôn tập kiểm tra Cuối học kỳ 1 — Vật lí 10', className:'10A', visible:true, mode:'practice', allowBook:true, trackFocus:true, maxLeave:0, requireFullscreen:true, sessionOpen:false, durationMinutes:45, showAnswers:false },
 { code:'VL10-MAU-02', name:'Bài kiểm tra thứ hai (chưa mở cho học sinh)', className:'10A', visible:false, mode:'test', allowBook:false, trackFocus:true, maxLeave:0, requireFullscreen:true, sessionOpen:false, durationMinutes:45, showAnswers:false },
]
const c=(id:string,label:string,options:string[],answer:string,hint:string,display?:'select'|'buttons'):Item=>({id,label,kind:'choice',options,answer,hint,display})
const tf=(id:string,label:string,answer:string,hint:string):Item=>({id,label,kind:'truefalse',options:['Đúng','Sai'],answer,hint})
const n=(id:string,label:string,answer:string,distractors:string[],accept:string[],hint:string):Item=>{
 const unit=(label.match(/\(([^)]*)\)\s*$/)?.[1]??'').split(',')[0].trim()
 const disp=(v:string)=>unit?`${v} ${unit}`:v
 const values=[answer,...distractors].filter((v,i,a)=>a.indexOf(v)===i).slice(0,4)
 const ordered=[...values]; ordered.splice(ordered.indexOf(answer),1)
 ordered.splice([...id].reduce((s,ch)=>s+ch.charCodeAt(0),0)%values.length,0,answer)
 return {id,label:label.replace(/\s*=\s*\?\s*(\([^)]*\))?\s*$/,'').replace(/\?\s*(\([^)]*\))?\s*$/,'').trim(),kind:'choice',options:ordered.map(disp),answer:disp(answer),accept:[...accept,answer,disp(answer)],hint}
}
// Bộ chuẩn 20 câu / 74 ý chấm điểm + 1 câu kết luận, thống nhất với Form/Space.
export const questions: Question[] = [
 { id:1, part:"A. Khởi động", title:"Ghép công thức với đại lượng", stem:"Chọn đại lượng mà mỗi công thức dùng để tính. d là độ dịch chuyển, s là quãng đường.", items:[
  c("1.1","v = v₀ + a·t — ghép với:",["Trọng lượng của vật", "Độ lớn lực ma sát trượt", "Vận tốc sau thời gian t", "Độ dịch chuyển sau thời gian t", "Độ lớn hợp lực của hai lực vuông góc", "Độ dịch chuyển khi biết v, v₀, a (không biết t)", "Độ lớn của lực gây gia tốc a cho vật khối lượng m", "Vận tốc trung bình"],"Vận tốc sau thời gian t","Cách nhận dạng: nhìn kí hiệu vế trái — v là vận tốc, d là độ dịch chuyển, s là quãng đường, F là lực, P là trọng lượng, μ là ma sát. Cách kiểm tra: đối chiếu đơn vị hai vế (m/s, m, N). Lỗi hay gặp: gọi d là quãng đường (d là độ dịch chuyển) hoặc nhầm công thức độ dịch chuyển với hệ thức độc lập thời gian.",'select'),
  c("1.2","d = v₀·t + ½·a·t² — ghép với:",["Trọng lượng của vật", "Độ lớn lực ma sát trượt", "Vận tốc sau thời gian t", "Độ dịch chuyển sau thời gian t", "Độ lớn hợp lực của hai lực vuông góc", "Độ dịch chuyển khi biết v, v₀, a (không biết t)", "Độ lớn của lực gây gia tốc a cho vật khối lượng m", "Vận tốc trung bình"],"Độ dịch chuyển sau thời gian t","Cách nhận dạng: nhìn kí hiệu vế trái — v là vận tốc, d là độ dịch chuyển, s là quãng đường, F là lực, P là trọng lượng, μ là ma sát. Cách kiểm tra: đối chiếu đơn vị hai vế (m/s, m, N). Lỗi hay gặp: gọi d là quãng đường (d là độ dịch chuyển) hoặc nhầm công thức độ dịch chuyển với hệ thức độc lập thời gian.",'select'),
  c("1.3","v² − v₀² = 2·a·d — ghép với:",["Trọng lượng của vật", "Độ lớn lực ma sát trượt", "Vận tốc sau thời gian t", "Độ dịch chuyển sau thời gian t", "Độ lớn hợp lực của hai lực vuông góc", "Độ dịch chuyển khi biết v, v₀, a (không biết t)", "Độ lớn của lực gây gia tốc a cho vật khối lượng m", "Vận tốc trung bình"],"Độ dịch chuyển khi biết v, v₀, a (không biết t)","Cách nhận dạng: nhìn kí hiệu vế trái — v là vận tốc, d là độ dịch chuyển, s là quãng đường, F là lực, P là trọng lượng, μ là ma sát. Cách kiểm tra: đối chiếu đơn vị hai vế (m/s, m, N). Lỗi hay gặp: gọi d là quãng đường (d là độ dịch chuyển) hoặc nhầm công thức độ dịch chuyển với hệ thức độc lập thời gian.",'select'),
  c("1.4","F = m·a — ghép với:",["Trọng lượng của vật", "Độ lớn lực ma sát trượt", "Vận tốc sau thời gian t", "Độ dịch chuyển sau thời gian t", "Độ lớn hợp lực của hai lực vuông góc", "Độ dịch chuyển khi biết v, v₀, a (không biết t)", "Độ lớn của lực gây gia tốc a cho vật khối lượng m", "Vận tốc trung bình"],"Độ lớn của lực gây gia tốc a cho vật khối lượng m","Cách nhận dạng: nhìn kí hiệu vế trái — v là vận tốc, d là độ dịch chuyển, s là quãng đường, F là lực, P là trọng lượng, μ là ma sát. Cách kiểm tra: đối chiếu đơn vị hai vế (m/s, m, N). Lỗi hay gặp: gọi d là quãng đường (d là độ dịch chuyển) hoặc nhầm công thức độ dịch chuyển với hệ thức độc lập thời gian.",'select'),
  c("1.5","P = m·g — ghép với:",["Trọng lượng của vật", "Độ lớn lực ma sát trượt", "Vận tốc sau thời gian t", "Độ dịch chuyển sau thời gian t", "Độ lớn hợp lực của hai lực vuông góc", "Độ dịch chuyển khi biết v, v₀, a (không biết t)", "Độ lớn của lực gây gia tốc a cho vật khối lượng m", "Vận tốc trung bình"],"Trọng lượng của vật","Cách nhận dạng: nhìn kí hiệu vế trái — v là vận tốc, d là độ dịch chuyển, s là quãng đường, F là lực, P là trọng lượng, μ là ma sát. Cách kiểm tra: đối chiếu đơn vị hai vế (m/s, m, N). Lỗi hay gặp: gọi d là quãng đường (d là độ dịch chuyển) hoặc nhầm công thức độ dịch chuyển với hệ thức độc lập thời gian.",'select'),
  c("1.6","Fₘₛₜ = μₜ·N — ghép với:",["Trọng lượng của vật", "Độ lớn lực ma sát trượt", "Vận tốc sau thời gian t", "Độ dịch chuyển sau thời gian t", "Độ lớn hợp lực của hai lực vuông góc", "Độ dịch chuyển khi biết v, v₀, a (không biết t)", "Độ lớn của lực gây gia tốc a cho vật khối lượng m", "Vận tốc trung bình"],"Độ lớn lực ma sát trượt","Cách nhận dạng: nhìn kí hiệu vế trái — v là vận tốc, d là độ dịch chuyển, s là quãng đường, F là lực, P là trọng lượng, μ là ma sát. Cách kiểm tra: đối chiếu đơn vị hai vế (m/s, m, N). Lỗi hay gặp: gọi d là quãng đường (d là độ dịch chuyển) hoặc nhầm công thức độ dịch chuyển với hệ thức độc lập thời gian.",'select'),
  c("1.7","F = √(F₁² + F₂²) — ghép với:",["Trọng lượng của vật", "Độ lớn lực ma sát trượt", "Vận tốc sau thời gian t", "Độ dịch chuyển sau thời gian t", "Độ lớn hợp lực của hai lực vuông góc", "Độ dịch chuyển khi biết v, v₀, a (không biết t)", "Độ lớn của lực gây gia tốc a cho vật khối lượng m", "Vận tốc trung bình"],"Độ lớn hợp lực của hai lực vuông góc","Cách nhận dạng: nhìn kí hiệu vế trái — v là vận tốc, d là độ dịch chuyển, s là quãng đường, F là lực, P là trọng lượng, μ là ma sát. Cách kiểm tra: đối chiếu đơn vị hai vế (m/s, m, N). Lỗi hay gặp: gọi d là quãng đường (d là độ dịch chuyển) hoặc nhầm công thức độ dịch chuyển với hệ thức độc lập thời gian.",'select'),
  c("1.8","vtb = d/t — ghép với:",["Trọng lượng của vật", "Độ lớn lực ma sát trượt", "Vận tốc sau thời gian t", "Độ dịch chuyển sau thời gian t", "Độ lớn hợp lực của hai lực vuông góc", "Độ dịch chuyển khi biết v, v₀, a (không biết t)", "Độ lớn của lực gây gia tốc a cho vật khối lượng m", "Vận tốc trung bình"],"Vận tốc trung bình","Cách nhận dạng: nhìn kí hiệu vế trái — v là vận tốc, d là độ dịch chuyển, s là quãng đường, F là lực, P là trọng lượng, μ là ma sát. Cách kiểm tra: đối chiếu đơn vị hai vế (m/s, m, N). Lỗi hay gặp: gọi d là quãng đường (d là độ dịch chuyển) hoặc nhầm công thức độ dịch chuyển với hệ thức độc lập thời gian.",'select'),
 ]},
 { id:2, part:"A. Khởi động", title:"Ghép tình huống với định luật Newton", stem:"Chọn định luật hoặc trạng thái phù hợp nhất.", items:[
  c("2.1","Xe đang chạy thẳng đều, hợp lực bằng 0, xe cứ chạy thẳng đều mãi. — ghép với:",["Định luật III Newton", "Điều kiện cân bằng: hợp lực bằng vectơ-không", "Định luật I Newton (quán tính)", "Định luật II Newton", "Khối lượng đặc trưng cho mức quán tính"],"Định luật I Newton (quán tính)","Cách nhận dạng: hợp lực bằng 0 và vật giữ nguyên trạng thái → Định luật I; liên hệ F, m, a → Định luật II; tương tác giữa hai vật → Định luật III; đứng yên cân bằng → hợp lực bằng vectơ-không.",'select'),
  c("2.2","Đẩy cùng một lực, xe nhẹ tăng tốc nhanh hơn xe nặng. — ghép với:",["Định luật III Newton", "Điều kiện cân bằng: hợp lực bằng vectơ-không", "Định luật I Newton (quán tính)", "Định luật II Newton", "Khối lượng đặc trưng cho mức quán tính"],"Định luật II Newton","Cách nhận dạng: hợp lực bằng 0 và vật giữ nguyên trạng thái → Định luật I; liên hệ F, m, a → Định luật II; tương tác giữa hai vật → Định luật III; đứng yên cân bằng → hợp lực bằng vectơ-không.",'select'),
  c("2.3","Đạp chân vào thành hồ, người bơi bị đẩy về phía trước. — ghép với:",["Định luật III Newton", "Điều kiện cân bằng: hợp lực bằng vectơ-không", "Định luật I Newton (quán tính)", "Định luật II Newton", "Khối lượng đặc trưng cho mức quán tính"],"Định luật III Newton","Cách nhận dạng: hợp lực bằng 0 và vật giữ nguyên trạng thái → Định luật I; liên hệ F, m, a → Định luật II; tương tác giữa hai vật → Định luật III; đứng yên cân bằng → hợp lực bằng vectơ-không.",'select'),
  c("2.4","Đèn treo đứng yên, tổng các lực tác dụng lên nút treo bằng 0. — ghép với:",["Định luật III Newton", "Điều kiện cân bằng: hợp lực bằng vectơ-không", "Định luật I Newton (quán tính)", "Định luật II Newton", "Khối lượng đặc trưng cho mức quán tính"],"Điều kiện cân bằng: hợp lực bằng vectơ-không","Cách nhận dạng: hợp lực bằng 0 và vật giữ nguyên trạng thái → Định luật I; liên hệ F, m, a → Định luật II; tương tác giữa hai vật → Định luật III; đứng yên cân bằng → hợp lực bằng vectơ-không.",'select'),
  c("2.5","Vật nặng khó thay đổi vận tốc hơn vật nhẹ. — ghép với:",["Định luật III Newton", "Điều kiện cân bằng: hợp lực bằng vectơ-không", "Định luật I Newton (quán tính)", "Định luật II Newton", "Khối lượng đặc trưng cho mức quán tính"],"Khối lượng đặc trưng cho mức quán tính","Cách nhận dạng: hợp lực bằng 0 và vật giữ nguyên trạng thái → Định luật I; liên hệ F, m, a → Định luật II; tương tác giữa hai vật → Định luật III; đứng yên cân bằng → hợp lực bằng vectơ-không.",'select'),
 ]},
 { id:3, part:"B. Hiểu khái niệm", title:"Hệ quy chiếu, quãng đường và độ dịch chuyển", stem:"Chọn từ đúng. |d| = s chỉ khi chuyển động thẳng không đổi chiều.", items:[
  c("3.1","Để xác định vị trí và thời gian chuyển động của một vật, ta cần: vật làm mốc, hệ tọa độ gắn với vật mốc, … và đồng hồ đo thời gian.",["mốc thời gian", "tốc độ của vật", "quãng đường đi được", "gia tốc của vật"],"mốc thời gian","Cách làm: vẽ trục tọa độ, quãng đường cộng mọi đoạn đã đi, độ dịch chuyển chỉ lấy vị trí cuối trừ vị trí đầu. Lỗi hay gặp: lấy quãng đường thay cho độ dịch chuyển khi vật quay lại."),
  c("3.2","Quãng đường đi được là đại lượng …, luôn …; độ dịch chuyển là đại lượng …, cho biết độ dài và hướng thay đổi vị trí.",["vectơ / không âm / vô hướng", "vô hướng / không âm / vectơ", "vô hướng / âm / vectơ", "vectơ / dương / vô hướng"],"vô hướng / không âm / vectơ","Cách làm: vẽ trục tọa độ, quãng đường cộng mọi đoạn đã đi, độ dịch chuyển chỉ lấy vị trí cuối trừ vị trí đầu. Lỗi hay gặp: lấy quãng đường thay cho độ dịch chuyển khi vật quay lại."),
  c("3.3","Khi vật chuyển động thẳng và không đổi chiều, độ lớn độ dịch chuyển … quãng đường đi được.",["lớn hơn", "nhỏ hơn", "bằng", "gấp đôi"],"bằng","Cách làm: vẽ trục tọa độ, quãng đường cộng mọi đoạn đã đi, độ dịch chuyển chỉ lấy vị trí cuối trừ vị trí đầu. Lỗi hay gặp: lấy quãng đường thay cho độ dịch chuyển khi vật quay lại."),
  c("3.4","Tốc độ trung bình tính theo …; vận tốc trung bình tính theo …",["độ dịch chuyển / quãng đường", "quãng đường / độ dịch chuyển", "gia tốc / vận tốc", "thời gian / quãng đường"],"quãng đường / độ dịch chuyển","Cách làm: vẽ trục tọa độ, quãng đường cộng mọi đoạn đã đi, độ dịch chuyển chỉ lấy vị trí cuối trừ vị trí đầu. Lỗi hay gặp: lấy quãng đường thay cho độ dịch chuyển khi vật quay lại."),
 ]},
 { id:4, part:"B. Hiểu khái niệm", title:"Đúng/Sai nhanh", stem:"Mỗi nhận định đúng hay sai?", items:[
  tf("4.1","Gia tốc đặc trưng cho sự biến thiên nhanh hay chậm của vận tốc theo thời gian, đơn vị là m/s².","Đúng","Gia tốc gắn với sự thay đổi của vận tốc theo thời gian."),
  tf("4.2","Vật chuyển động nhanh dần đều khi gia tốc a và vận tốc v trái dấu nhau.","Sai","Nhanh dần khi a và v cùng dấu (a·v > 0); trái dấu là chậm dần đều."),
  tf("4.3","Chất điểm cân bằng khi hợp lực của các lực tác dụng lên nó bằng vectơ-không.","Đúng","Điều kiện cân bằng: hợp lực bằng vectơ-không."),
  tf("4.4","Lực căng của sợi dây nhẹ, không dãn có phương vuông góc với sợi dây.","Sai","Lực căng có phương dọc theo sợi dây, hướng từ vật về phía điểm treo, độ lớn bằng nhau tại mọi điểm trên dây."),
  tf("4.5","Cặp lực và phản lực không cân bằng nhau vì chúng đặt vào hai vật khác nhau.","Đúng","Cặp lực và phản lực đặt vào hai vật khác nhau nên không triệt tiêu nhau."),
 ]},
 { id:5, part:"C. Làm theo bước", title:"Tốc độ và vận tốc trung bình", stem:"Học sinh đi 100 m về phía đông trong 25 s, rồi quay lại 20 m về phía tây trong 15 s.", items:[
  n("5.1","Bước 1: Quãng đường s = 100 + 20 = ? (m)","120",["96", "150", "125"],["120", "120 m", "120m"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("5.2","Bước 1: Độ dịch chuyển d = 100 − 20 = ? (m, về phía đông)","80",["64", "100", "85"],["80", "80 m", "80m"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("5.3","Bước 1: Thời gian t = 25 + 15 = ? (s)","40",["32", "50", "45"],["40", "40 s", "40s"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("5.4","Kết quả: Tốc độ trung bình = s/t = ? (m/s)","3",["2,4", "3,8", "5"],["3", "3 m/s", "3m/s", "3,0", "3.0"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("5.5","Kết quả: Vận tốc trung bình = d/t = ? (m/s)","2",["1,6", "2,5", "4"],["2", "2 m/s", "2m/s", "2,0", "2.0"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
 ]},
 { id:6, part:"C. Làm theo bước", title:"Cộng vận tốc xuôi dòng", stem:"Ca nô đi xuôi dòng, vận tốc so với nước 7 m/s, dòng nước 2 m/s, đoạn sông 180 m.", items:[
  c("6.1","Bước 1: Ca nô đi xuôi dòng nên vận tốc so với bờ bằng … vận tốc của ca nô so với nước và vận tốc của nước so với bờ.",["hiệu", "tổng", "tích", "thương"],"tổng","Cách nhận dạng: xuôi dòng thì cộng vận tốc, ngược dòng thì trừ. Kiểm tra: vận tốc so với bờ khi xuôi dòng phải lớn hơn vận tốc so với nước."),
  n("6.2","Kết quả: Vận tốc của ca nô so với bờ v = 7 + 2 = ? (m/s)","9",["7,2", "11,2", "11"],["9", "9 m/s", "9m/s"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("6.3","Kết quả: Thời gian t = s/v = 180/9 = ? (s)","20",["16", "25", "10"],["20", "20 s", "20s"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
 ]},
 { id:7, part:"C. Làm theo bước", title:"Đồ thị độ dịch chuyển – thời gian", stem:"Đồ thị d–t từ (0 s; 10 m) đến (6 s; 40 m), sau đó nằm ngang đến 9 s.", items:[
  c("7.1","Bước 1: Độ dốc của đồ thị d–t cho biết đại lượng nào?",["Gia tốc", "Vận tốc", "Quãng đường", "Vị trí ban đầu"],"Vận tốc","Cách 1: v = Δd/Δt từ hai điểm đầu–cuối đoạn thẳng. Cách 2: nhìn độ dốc — dốc càng lớn càng nhanh, đoạn nằm ngang thì v = 0."),
  n("7.2","Kết quả: Vận tốc trong 6 giây đầu v = (40 − 10)/(6 − 0) = ? (m/s)","5",["4", "6,2", "7"],["5", "5 m/s", "5m/s"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  c("7.3","Từ 6 s đến 9 s đồ thị nằm ngang, vận tốc bằng bao nhiêu?",["2 m/s", "0 m/s", "5 m/s", "10 m/s"],"0 m/s","Đồ thị d–t nằm ngang nghĩa là độ dịch chuyển không đổi, vật đứng yên nên vận tốc bằng 0."),
  c("7.4","Từ 6 s đến 9 s, vật chuyển động thế nào?",["Nhanh dần đều", "Chậm dần đều", "Đứng yên", "Thẳng đều với vận tốc 5 m/s"],"Đứng yên","Cách 1: v = Δd/Δt từ hai điểm đầu–cuối đoạn thẳng. Cách 2: nhìn độ dốc — dốc càng lớn càng nhanh, đoạn nằm ngang thì v = 0."),
 ]},
 { id:8, part:"C. Làm theo bước", title:"Vận tốc khi tăng tốc", stem:"Vật khởi hành từ nghỉ, gia tốc 1,5 m/s² trong 8 s.", items:[
  c("8.1","Bước 2: Công thức cần dùng là:",["v = v₀ + a·t", "d = v₀·t + ½·a·t²", "v² − v₀² = 2·a·d", "F = m·a"],"v = v₀ + a·t","Cách 1: v = v₀ + a·t với v₀ = 0. Cách kiểm tra: mỗi giây vận tốc tăng thêm a (m/s), sau t giây tăng a·t."),
  n("8.2","Kết quả: v = 0 + 1,5 × 8 = ? (m/s)","12",["9,6", "15", "14"],["12", "12 m/s", "12m/s"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
 ]},
 { id:9, part:"C. Làm theo bước", title:"Độ dịch chuyển khi tăng tốc", stem:"Cùng chuyển động Câu 8: từ nghỉ, a = 1,5 m/s², t = 8 s.", items:[
  c("9.1","Sắp xếp bước giải: Bước 1 là bước nào?",["Tóm tắt: v₀ = 0 m/s; a = 1,5 m/s²; t = 8 s", "Chọn công thức: d = v₀·t + ½·a·t²", "Thay số vào công thức rồi tính d"],"Tóm tắt: v₀ = 0 m/s; a = 1,5 m/s²; t = 8 s","Thứ tự trình bày: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  c("9.2","Bước 2: Công thức cần dùng là:",["v = v₀ + a·t", "d = v₀·t + ½·a·t²", "v² − v₀² = 2·a·d", "P = m·g"],"d = v₀·t + ½·a·t²","Cách 1: s = v₀·t + ½·a·t². Cách 2 kiểm tra: s = vận tốc trung bình × t = ((v₀+v)/2)·t."),
  c("9.3","Sắp xếp bước giải: Bước 2 là bước nào?",["Tóm tắt: v₀ = 0 m/s; a = 1,5 m/s²; t = 8 s", "Chọn công thức: d = v₀·t + ½·a·t²", "Thay số vào công thức rồi tính d"],"Chọn công thức: d = v₀·t + ½·a·t²","Thứ tự trình bày: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("9.4","Kết quả: d = 0 + ½ × 1,5 × 8² = ? (m)","48",["38,4", "60", "53"],["48", "48 m", "48m"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  c("9.5","Sắp xếp bước giải: Bước 3 là bước nào?",["Tóm tắt: v₀ = 0 m/s; a = 1,5 m/s²; t = 8 s", "Chọn công thức: d = v₀·t + ½·a·t²", "Thay số vào công thức rồi tính d"],"Thay số vào công thức rồi tính d","Thứ tự trình bày: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
 ]},
 { id:10, part:"C. Làm theo bước", title:"Hệ thức độc lập thời gian", stem:"Vật tăng tốc từ 6 m/s lên 14 m/s, a = 2 m/s², không cho thời gian.", items:[
  c("10.1","Bước 1: Đề không cho thời gian t nên dùng hệ thức nào?",["v = v₀ + a·t", "d = v₀·t + ½·a·t²", "v² − v₀² = 2·a·d", "F = m·a"],"v² − v₀² = 2·a·d","Dấu hiệu nhận dạng: đề không cho thời gian → dùng hệ thức độc lập v² − v₀² = 2·a·s. Lỗi hay gặp: quên hệ số 2 hoặc quên bình phương vận tốc."),
  n("10.2","Kết quả: d = (14² − 6²)/(2 × 2) = ? (m)","40",["32", "50", "45"],["40", "40 m", "40m"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
 ]},
 { id:11, part:"C. Làm theo bước", title:"Định luật II Newton và trọng lượng", stem:"Lấy g = 10 m/s². ΣF = Fₕₗ = m·a.", items:[
  n("11.1","Kết quả: F = m·a = 6 × 2,5 = ? (N)","15",["12", "18,8", "17"],["15", "15 N", "15N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("11.2","Kết quả: Trọng lượng P = m·g = 7 × 10 = ? (N)","70",["56", "87,5", "75"],["70", "70 N", "70N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("11.3","Vật treo cân bằng nên lực căng T = P = ? (N)","70",["56", "87,5", "75"],["70", "70 N", "70N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
 ]},
 { id:12, part:"C. Làm theo bước", title:"Hợp lực vuông góc và ma sát", stem:"Hai lực vuông góc 6 N và 8 N. Vật 10 kg trên sàn ngang, μₜ = 0,2, g = 10 m/s².", items:[
  n("12.1","Kết quả: F = √(6² + 8²) = ? (N)","10",["8", "12,5", "12"],["10", "10 N", "10N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("12.2","Bước 1: Phản lực N = P = m·g = 10 × 10 = ? (N)","100",["80", "125", "105"],["100", "100 N", "100N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("12.3","Kết quả: Fₘₛₜ = μₜ·N = 0,2 × 100 = ? (N)","20",["16", "25", "10"],["20", "20 N", "20N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
 ]},
 { id:13, part:"D. Vận dụng", title:"Định nghĩa gia tốc", stem:"Chọn đáp án đúng nhất.", items:[
  c("13.1","Gia tốc là đại lượng đặc trưng cho",["sự nhanh hay chậm của chuyển động.", "sự biến thiên nhanh hay chậm của vận tốc theo thời gian.", "quãng đường vật đi được trong một đơn vị thời gian.", "vị trí ban đầu và vị trí kết thúc của vật."],"sự biến thiên nhanh hay chậm của vận tốc theo thời gian.","Từ khóa: gia tốc gắn với sự biến thiên của vận tốc theo thời gian, không phải độ nhanh của chuyển động."),
 ]},
 { id:14, part:"D. Vận dụng", title:"Dấu vận tốc và gia tốc", stem:"Xe lùi theo chiều âm và hãm phanh chậm dần.", items:[
  c("14.1","Ô tô đang lùi theo chiều âm của trục tọa độ thì người lái hãm phanh, xe chậm dần đều. Trong giai đoạn xe còn chuyển động, dấu của gia tốc a và vận tốc v là",["a < 0 và v < 0.", "a > 0 và v > 0.", "a > 0 và v < 0.", "a < 0 và v > 0."],"a > 0 và v < 0.","Lập bảng dấu: xe lùi v < 0, hãm phanh chậm dần nên a trái dấu v, tức a > 0 và a·v < 0."),
 ]},
 { id:15, part:"D. Vận dụng", title:"Hợp lực bằng không", stem:"Xe chuyển động thẳng đều, ΣF = Fₕₗ = 0.", items:[
  c("15.1","Xe trượt đang chuyển động thẳng đều trên mặt băng nhẵn, hợp lực tác dụng lên xe bằng 0. Xe sẽ",["dừng lại ngay lập tức.", "chuyển động chậm dần rồi dừng lại.", "tiếp tục chuyển động thẳng đều với vận tốc không đổi.", "chuyển động nhanh dần theo hướng ban đầu."],"tiếp tục chuyển động thẳng đều với vận tốc không đổi.","Hợp lực bằng 0 không có nghĩa vật dừng lại; vật giữ nguyên vận tốc đang có (Định luật I Newton)."),
 ]},
 { id:16, part:"D. Vận dụng", title:"Lực căng dây", stem:"Dây nhẹ, không dãn, đang căng.", items:[
  c("16.1","Treo vật nặng bằng sợi dây nhẹ, không dãn đang căng. Phát biểu đúng về lực căng dây là",["Lực căng có phương vuông góc với sợi dây.", "Lực căng lớn nhất ở đầu trên, nhỏ nhất ở đầu dưới của dây.", "Lực căng có phương dọc theo sợi dây và có độ lớn bằng nhau tại mọi điểm trên dây.", "Lực căng chỉ xuất hiện khi dây bị chùng."],"Lực căng có phương dọc theo sợi dây và có độ lớn bằng nhau tại mọi điểm trên dây.","Dây nhẹ, không dãn: lực căng dọc theo dây, độ lớn bằng nhau tại mọi điểm trên dây."),
 ]},
 { id:17, part:"E. Gần đề thi", title:"Ô tô hãm phanh", stem:"Ô tô 800 kg chạy 36 km/h, hãm phanh |a| = 2,5 m/s² đến khi dừng.", items:[
  n("17.1","Khung tính: Tốc độ ban đầu v₀ = 36/3,6 = ? (m/s)","10",["8", "12,5", "12"],["10", "10 m/s", "10m/s"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("17.2","Khung tính: Thời gian hãm phanh t = (0 − 10)/(−2,5) = ? (s)","4",["3,2", "5", "6"],["4", "4 s", "4s"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("17.3","Khung tính: Quãng đường đi thêm s = (0 − 100)/(−5) = ? (m)","20",["16", "25", "10"],["20", "20 m", "20m"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("17.4","Khung tính: Hợp lực hãm F = m·|a| = 800 × 2,5 = ? (N)","2000",["1600", "2500", "2005"],["2000", "2 000", "2000 N", "2 000 N", "2000N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  tf("17.5","Tốc độ ban đầu của ô tô là 10 m/s.","Đúng","Cách 1: đổi km/h sang m/s bằng cách chia 3,6; chọn chiều dương là chiều chuyển động nên a âm. Cách 2 kiểm tra quãng đường: s = ((v₀+v)/2)·t = ((10+0)/2)×4 = 20 m. Lực hãm F = m·|a|."),
  tf("17.6","Thời gian hãm phanh đến khi dừng hẳn là 4 s.","Đúng","Cách 1: đổi km/h sang m/s bằng cách chia 3,6; chọn chiều dương là chiều chuyển động nên a âm. Cách 2 kiểm tra quãng đường: s = ((v₀+v)/2)·t = ((10+0)/2)×4 = 20 m. Lực hãm F = m·|a|."),
  tf("17.7","Quãng đường ô tô đi thêm đến khi dừng hẳn là 40 m.","Sai","Cách 1: đổi km/h sang m/s bằng cách chia 3,6; chọn chiều dương là chiều chuyển động nên a âm. Cách 2 kiểm tra quãng đường: s = ((v₀+v)/2)·t = ((10+0)/2)×4 = 20 m. Lực hãm F = m·|a|."),
  tf("17.8","Độ lớn hợp lực hãm tác dụng lên ô tô là 2 000 N.","Đúng","Cách 1: đổi km/h sang m/s bằng cách chia 3,6; chọn chiều dương là chiều chuyển động nên a âm. Cách 2 kiểm tra quãng đường: s = ((v₀+v)/2)·t = ((10+0)/2)×4 = 20 m. Lực hãm F = m·|a|."),
 ]},
 { id:18, part:"E. Gần đề thi", title:"Kéo vật trên sàn có ma sát", stem:"Vật 3 kg kéo ngang 9 N thì thẳng đều, g = 10 m/s².", items:[
  n("18.1","Khung tính: Trọng lượng P = m·g = 3 × 10 = ? (N)","30",["24", "37,5", "35"],["30", "30 N", "30N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("18.2","Khung tính: Vật thẳng đều nên lực ma sát trượt Fₘₛₜ = F = ? (N)","9",["7,2", "11,2", "11"],["9", "9 N", "9N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("18.3","Khung tính: Nếu tăng lực kéo lên 18 N, gia tốc a = (18 − 9)/3 = ? (m/s²)","3",["2,4", "3,8", "5"],["3", "3 m/s²", "3 m/s2", "3m/s²"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  tf("18.4","Trọng lượng của vật là 30 N và phản lực của sàn cũng là 30 N.","Đúng","Vật thẳng đều → hợp lực bằng 0 → lực kéo bằng lực ma sát. Khi tăng lực kéo: a = (F − Fₘₛₜ)/m. Cặp lực và phản lực phải đặt vào hai vật khác nhau."),
  tf("18.5","Lực ma sát trượt tác dụng lên vật có độ lớn 9 N.","Đúng","Vật thẳng đều → hợp lực bằng 0 → lực kéo bằng lực ma sát. Khi tăng lực kéo: a = (F − Fₘₛₜ)/m. Cặp lực và phản lực phải đặt vào hai vật khác nhau."),
  tf("18.6","Nếu tăng lực kéo lên 18 N, vật nhanh dần đều với gia tốc 2 m/s².","Sai","Vật thẳng đều → hợp lực bằng 0 → lực kéo bằng lực ma sát. Khi tăng lực kéo: a = (F − Fₘₛₜ)/m. Cặp lực và phản lực phải đặt vào hai vật khác nhau."),
  tf("18.7","Lực kéo F và trọng lực P là cặp lực và phản lực theo Định luật III Newton.","Sai","Vật thẳng đều → hợp lực bằng 0 → lực kéo bằng lực ma sát. Khi tăng lực kéo: a = (F − Fₘₛₜ)/m. Cặp lực và phản lực phải đặt vào hai vật khác nhau."),
 ]},
 { id:19, part:"E. Gần đề thi", title:"Tự luận theo khung: tăng tốc", stem:"Ô tô từ nghỉ, nhanh dần đều a = 1,6 m/s² trong 5 s. Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận.", items:[
  n("19.1","Vận tốc sau 5 s: v = v₀ + a·t = 0 + 1,6 × 5 = ? (m/s)","8",["6,4", "10", "4"],["8", "8 m/s", "8m/s"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("19.2","Quãng đường sau 5 s: d = v₀·t + ½·a·t² = 0 + ½ × 1,6 × 5² = ? (m)","20",["16", "25", "10"],["20", "20 m", "20m"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  c("19.3","Chọn câu kết luận trình bày đúng và đầy đủ nhất:",["Vậy vận tốc là 8, quãng đường là 20.", "Sau 5 s, ô tô đạt vận tốc 8 m/s và đi được quãng đường 20 m.", "Kết quả: v = 8 m/s.", "Ô tô đi được 20 m."],"Sau 5 s, ô tô đạt vận tốc 8 m/s và đi được quãng đường 20 m.","Câu kết luận phải nêu đủ cả hai kết quả kèm đơn vị và mốc thời gian."),
 ]},
 { id:20, part:"E. Gần đề thi", title:"Tự luận theo khung: đèn treo hai dây", stem:"Đèn 2,5 kg treo cân bằng, OA nằm ngang, OB nghiêng 30° so với phương ngang, g = 10 m/s².", items:[
  n("20.1","Bước 1: Trọng lượng của đèn P = m·g = 2,5 × 10 = ? (N)","25",["20", "31,2", "30"],["25", "25 N", "25N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("20.2","Bước 3: Thành phần đứng của TB cân bằng trọng lượng: TB = P/sin(30°) = 25/0,5 = ? (N)","50",["40", "62,5", "55"],["50", "50 N", "50N"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  n("20.3","Bước 4: TA = TB·cos(30°) = 50 × (√3/2) ≈ ? (N, làm tròn một chữ số thập phân)","43,3",["34,6", "54,1", "48,3"],["43,3", "43.3", "43,3 N", "43.3 N", "43,3N", "43,30", "43.30"],"Làm theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận."),
  { id:'20.4', label:'Viết một câu kết luận đầy đủ, có số liệu và đơn vị:', kind:'text', answer:'', hint:'Viết đủ lực căng của hai dây OA và OB, kèm đơn vị N.' },
 ]},
]

export const totalGraded = questions.reduce((sum,q)=>sum+q.items.filter(i=>i.kind!=='text').length,0)
export const teacherId = 'liemlt2'
export interface SampleStudent { id: string; name: string; password: string }
// Chỉ tài khoản mẫu/demo. Mật khẩu thật không nằm trong mã nguồn; khi nối máy chủ,
// xác thực qua /api/auth bằng biến môi trường phía máy chủ.
export const sampleStudents: SampleStudent[] = [
 { id:'demo123', name:'Học sinh demo', password:'matkhau-mau-demo' },
 { id:'HS-MAU-01', name:'Học sinh mẫu 1', password:'matkhau-mau-1' },
 { id:'HS-MAU-02', name:'Học sinh mẫu 2', password:'matkhau-mau-2' },
 { id:'HS-MAU-03', name:'Học sinh mẫu 3', password:'matkhau-mau-3' },
]
