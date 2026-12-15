# Lộ trình sản phẩm Web kiểm tra — Lớp 10A

Cập nhật: đêm 13–14/12/2026. Đầu mối: Mi na điều phối đội 6 vai (sản phẩm, UX/UI, kỹ thuật/bảo mật, QA, dữ liệu/đồng bộ, nội dung/ngân hàng câu hỏi).

## Hiện trạng

- Sản phẩm hiện tại: web làm bài `web-kiem-tra-lop-10a` và bản Vite này cùng bài 14 câu/44 ý (43 ý chấm + 1 kết luận bắt buộc chọn), lớp 10A 32 học sinh; Google Form 20 câu/74 ý là bản cũ dự phòng, không còn là chuẩn nội dung.
- Đã đạt: audit khoa học/công thức/dính đề ĐẠT, P0/P1 nội dung đóng, 43/43 ý chấm khớp khóa, demo giỏi 10,0/chưa giỏi 3,2 đã xóa, danh mục nhiều bài bật/tắt, sửa câu trực tiếp, SGK KNTT 142 trang xem kèm, ghi nhận rời trang, đồng bộ Sheets khi nộp + đối soát, Form→Sheets và quản lý mỗi 3 phút.
- Chưa đạt/chưa chứng minh: bản public học sinh thiết bị riêng, phiên giáo viên thật kiểm trực tiếp, ô chạm quản lý 36px, một số action chưa xác thực, chế độ Kiểm tra trả đáp án sau nộp, hai luồng Form/Web cùng ghi đè bảng tổng hợp Sheets, chưa đo hiệu quả học tập/thời gian tiết kiệm/sẵn sàng trả tiền (chưa đo).

## Đêm nay — làm ngay

1. Bảo mật trước public: khóa action demo/đồng bộ/seed bằng xác thực giáo viên; ép đổi mật khẩu lần đầu ở máy chủ; chế độ Kiểm tra không trả đáp án đúng/phản hồi sau nộp; chống nộp trùng idempotency; lỗi đăng nhập chung chung + khóa tạm khi sai nhiều; siết payload.
2. UX an toàn: ô chạm quản lý 44px; hiện trạng thái tự lưu trên điện thoại; thống nhất diễn đạt 43 ý chấm tự động + 1 ý kết luận bắt buộc chọn; gộp dòng thời gian đồng bộ; focus-visible; cảnh báo ghi nhận chuyển trang trên mobile; hiện/ẩn mật khẩu + hướng dẫn quên mật khẩu.
3. Dữ liệu: KetQua là sổ cái hợp nhất, bổ sung Nguồn/Chế độ/mã nguồn; điểm dạng số; gỡ mật khẩu ban đầu dạng rõ khỏi Sheets; trạng thái đối soát trên TongQuan; một bộ tổng hợp duy nhất tính Diem_10A/ThongKeCau từ KetQua.
4. Nội dung: nhãn phân loại phía giáo viên, bảng bao phủ chủ đề/mức độ, đóng dấu phiên bản bộ bài, quy ước điểm ghi rõ.
5. QA: demo giỏi/chưa giỏi chạy lại rồi xóa sạch; mobile 390px; đồng bộ chạy hai lần không trùng; lớp về 32, 0 nộp thật.

Nghiệm thu đêm: action không xác thực bị từ chối; chưa đổi mật khẩu không lấy đề/nộp được; Kiểm tra nộp trắng không nhận khóa; nộp hai lần một attempt; demo 10,0/3,2; Sheets không dữ liệu test; mobile không tràn ngang.

## Tuần này — pilot một lớp

- Ông chủ chốt lịch mở bài, chế độ Luyện tập/Kiểm tra, làm lại, hiện đáp án khi nào, xử lý quên mật khẩu/mất mạng.
- Kiểm thiết bị thật Android/iPhone/máy tính, mạng trường/di động; phiên giáo viên thật trọn vòng.
- Cho lớp 10A làm thật, đo đăng nhập/nộp thành công, thời gian, lỗi, hỗ trợ, thời gian giáo viên xử lý; không suy diễn hiệu quả khi chưa đo.
- Hướng dẫn một trang học sinh, một trang giáo viên; mẫu tạo bài thứ hai; sao lưu/xuất/khôi phục thử; khóa sửa câu khi bài đang mở hoặc tạo phiên bản.
- Xử lý P2 chặn pilot trước, P2 còn lại theo ảnh hưởng.

Nghiệm thu tuần: không mất bài/sai điểm/lộ đáp án; kết quả hiện sau tối đa một chu kỳ đồng bộ hoặc có trạng thái đang đồng bộ; báo cáo pilot bằng số thật.

## Tháng này — mở rộng có kiểm soát

- Thêm một lớp cùng môn Vật lí trước, rồi bài/môn khác bằng mẫu dữ liệu; dữ liệu tách theo lớp/bài/mã bài.
- Ngân hàng câu hỏi: mã ý bền vững, môn/khối/bài SGK/chủ đề/kỹ năng/mức độ/dạng/trạng thái/phiên bản/phụ thuộc; biến thể số liệu; trộn đề có ràng buộc ma trận, không tách câu chuỗi.
- Nhập học sinh hàng loạt, báo cáo tiến bộ, sao lưu tự động, đồng bộ xác định thay agent task, tách bundle học sinh/giáo viên.
- Phỏng vấn giáo viên Vật lí/KHTN dùng thử; đo thời gian tạo bài/hỗ trợ.

Nghiệm thu tháng: thêm lớp/bài không sửa code lõi; giáo viên tạo/sao chép bài theo hướng dẫn; thống kê tách đúng; khôi phục dữ liệu được.

## Quý này — quyết định thương mại

- Nhóm nhỏ giáo viên dùng thử có kiểm soát; tách quyền/dữ liệu từng giáo viên/lớp; onboarding/hỗ trợ; quy định lưu/xóa/xuất dữ liệu học sinh; quyền SGK.
- Thử gói thủ công trước thanh toán tự động: nội bộ, theo giáo viên/học kỳ, theo lớp/bài, theo tổ/nhà trường, kèm gói nội dung.
- Quyết định dựa bằng chứng: công cụ nội bộ, sản phẩm giáo viên, hay giải pháp nhà trường; đánh giá chuyển khỏi Form/Sheets theo quy mô/lỗi/chi phí.

## Rủi ro chính

Public vội mất niềm tin; lệch dữ liệu Form/Web/Sheets; lộ đáp án/dữ liệu học sinh; bản quyền SGK; chi phí tạo nội dung cao; ông chủ thành điểm hỗ trợ duy nhất; ghi nhận rời trang không phải chống gian lận tuyệt đối.

## Quyết định cần ông chủ chốt

1. Public pilot 10A khi nào, chế độ nào, làm lại/hiện đáp án ra sao.
2. Lớp/môn mở rộng tiếp theo và người phụ trách nội dung.
3. Mở cho giáo viên khác hay chỉ nội bộ; quyền dùng ngân hàng câu hỏi, hỗ trợ, dữ liệu.
4. Giá/gói thử nghiệm sau khi đo pilot; chưa chốt giá cuối khi chưa đo sẵn sàng trả tiền.
5. Duyệt P2 nội dung/giao diện còn tồn.
