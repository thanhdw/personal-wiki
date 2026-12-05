# Sơ đồ, công thức và hộp lưu ý trong bài

articles · xong · cập nhật 2026-12-05

## Làm gì
Thân bài (`body_md`) có thể chứa sơ đồ Mermaid, công thức toán và hộp lưu ý, ngoài Markdown GFM đã có. Bài không dùng các cú pháp này hiển thị như trước. Thư viện Mermaid chỉ được tải trên trang có sơ đồ.

## Cách dùng
Viết trong `body_md` của file bài, rồi nhập lại bằng `npm run kb:import-articles`; mở `/articles/<slug>` để xem.

- Sơ đồ: khối code ` ```mermaid `. Sơ đồ được vẽ trong trình duyệt và đổi màu theo giao diện sáng hoặc tối. Khi đang tải, hoặc khi sơ đồ sai cú pháp, trang hiện mã gốc (kèm dòng báo lỗi nếu sai).
- Công thức: `$$...$$`. Viết cùng dòng với chữ thì là công thức trong dòng; viết `$$` trên dòng riêng thì là công thức riêng một khối. Một dấu `$` lẻ vẫn là chữ thường (`50$`, `$6k`). Muốn viết chữ `$$` thì thoát thành `\$\$`.
- Hộp lưu ý: `:::callout[Tiêu đề]{type="warning"}` … `:::`. `type` nhận `note`, `tip` hoặc `warning`; giá trị khác thành `note`. Không ghi `[Tiêu đề]` thì hộp dùng tiêu đề mặc định ("Ghi chú", "Mẹo", "Lưu ý").
- Một khối `::tên` hoặc `:::tên` không được hỗ trợ sẽ hiện khung báo lỗi đỏ, không bị xoá. Chữ dạng `PHP:Go` trong câu được giữ nguyên như đã viết.

## Thành phần
- `ArticleBody`: `src/components/article-body.tsx` (remark-math, remark-directive, rehype-katex)
- `MermaidDiagram`: `src/components/mermaid-diagram.tsx` (client component, `securityLevel: "strict"`)
- `remarkDirectives`: `src/lib/remark-directives.ts`
- CSS KaTeX: import trong `src/app/articles/[slug]/page.tsx`; `.katex-display` cuộn ngang trong `src/app/globals.css`
- Chữ hiển thị: `article.diagramError`, `article.directiveError`, `callout.*` trong `src/messages/vi.json`

## Giới hạn, việc còn lại
- Chưa có ảnh, video (`::image`, `::video`) và mô hình 3D (`::model3d`).
- Một dòng bắt đầu bằng `$$` mà không có `$$` đóng sẽ biến phần còn lại của bài thành công thức.

## Lịch sử
- 2026-12-05 · chưa commit · thêm sơ đồ Mermaid, công thức KaTeX, hộp lưu ý
