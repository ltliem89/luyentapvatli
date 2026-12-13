# Mẫu dữ liệu một bài kiểm tra — Web kiểm tra

Dùng mẫu này mỗi khi thêm bài mới vào Web kiểm tra (slug `web-kiem-tra-lop-10a`).
Agent chỉ cần nạp bài theo mẫu, không dựng lại web, không sửa code lõi.

## Thông tin bài

- Mã bài: `VL10-...` (duy nhất, không trùng bài cũ)
- Tên bài: ...
- Lớp được giao: 10A
- Môn: Vật lí 10
- Chế độ mặc định: Luyện tập (mở gợi ý) / Kiểm tra (khóa gợi ý)
- Trạng thái hiển thị cho học sinh: Bật / Tắt (bài mới mặc định Tắt, giáo viên duyệt rồi mới Bật)
- Thứ tự hiển thị: số nguyên, nhỏ hiện trước

## Cấu trúc câu hỏi

Mỗi câu gồm: số câu, phần (A–E hoặc tên phần), đề bài/tình huống, hình ảnh (nếu có),
các ý chấm. Mỗi ý chấm gồm:

- Tiêu đề ý
- Dạng: chọn đáp án (radio/dropdown) / điền số / điền chữ / viết kết luận
- Phương án (nếu chọn đáp án)
- Đáp án đúng (điền số ghi đủ biến thể chấp nhận: dấu phẩy/chấm, có/không đơn vị)
- Điểm của ý
- Cách thực hiện: hướng dẫn/lời giải mẫu (chỉ hiện ở chế độ Luyện tập và phía giáo viên)
- Phản hồi đúng/sai (nếu có)

## Quy tắc khi nạp bài mới

1. Số liệu không trùng đề thi thật; dạng câu sát đề, diễn đạt linh hoạt.
2. Kiểm định khoa học + hiển thị công thức trước khi bật cho học sinh.
3. Nạp bài ở trạng thái Tắt → giáo viên xem thử ở chế độ giáo viên → Bật cho học sinh.
4. Điểm, thống kê từng câu, lịch sử nộp tách riêng theo mã bài.
5. Đồng bộ danh mục bài sang Google Sheets quản lý (sheet BaiKiemTra) của phuthienle722@gmail.com.
