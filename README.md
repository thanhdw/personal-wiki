# personal-wiki

Ứng dụng web chạy trên máy cá nhân để lưu và tra cứu ghi chép, kinh nghiệm và kiến thức. Dữ liệu được đưa vào qua các gói nhập (bundle JSON) theo schema `schema/import-bundle.schema.json`.

Công nghệ: Next.js 16 (App Router), PostgreSQL 17 chạy trong Docker, Drizzle ORM, shadcn/ui.

## Cài đặt lần đầu

Cần có Node 24 và Docker Desktop.

```bash
npm install
cp .env.example .env
npm run db:up            # khởi động Postgres ở cổng 5433 (chỉ nghe trên 127.0.0.1)
npm run db:migrate       # tạo bảng trong database kb
npm run db:migrate:test  # tạo bảng trong database kb_test để chạy test
```

## Nhập dữ liệu

Một gói nhập chứa toàn bộ một nguồn: nguồn, lĩnh vực, chủ thể, các mục. Nhập lại cùng một gói không sinh mục trùng.

```bash
npm run kb:import -- bundles/my-notes.json --dry-run   # xem số mục sẽ thêm hoặc cập nhật
npm run kb:import -- bundles/my-notes.json             # nhập thật
npm run kb:import-articles -- bundles/my-notes/articles/ # nhập bài tổng hợp, mỗi file là mọi bài của một chủ thể
npm run kb:schema                                      # xuất lại JSON schema của gói nhập
```

Database chia ba schema: `dim` (lĩnh vực, chủ thể, tag dùng chung), `raw` (mục gốc, chỉ thêm) và `curated` (bài tổng hợp, mức lương, lần làm sạch). `original_text` chỉ được ghi một lần, lúc thêm mục; các lần nhập sau chỉ cập nhật năm, nơi chốn và chủ thể.

```bash
npm run kb:pending                          # chủ thể còn mục chưa làm sạch
npm run kb:pending -- --subject <slug>      # các mục chưa làm sạch của một chủ thể
```

## Chạy ứng dụng

```bash
npm run dev      # http://localhost:3000
npm test         # test với database kb_test
npm run build    # kiểm tra build và type
```

| Đường dẫn | Nội dung |
|-----------|----------|
| `/` | Ô tìm kiếm, các lĩnh vực, 20 mục mới nhất |
| `/search?q=&domain=&section=&year=&page=` | Tìm không dấu, theo tên gọi khác, lọc theo lĩnh vực, phần, năm; 50 kết quả mỗi trang, chủ thể khớp tên đứng trước |
| `/domains/<slug>` | Danh sách chủ thể, sắp theo số mục hoặc theo tên |
| `/subjects/<slug>?tab=&page=` | Một chủ thể: tên gọi khác, địa điểm, các tab Review, Phỏng vấn, Nội dung (20 mục mỗi trang), chủ thể liên quan cùng lĩnh vực |
| `/admin/imports` | Lịch sử các lần nhập: gói nhập, số mục mới, cập nhật, số chủ thể |
| `/articles/<slug>` | Một bài tổng hợp: nội dung Markdown, link sang chủ thể khác, các đoạn gốc đã dùng |
| `/api/search?q=` | JSON gợi ý cho ô tìm kiếm |

## Sao lưu và dựng lại

```bash
mkdir -p backup
docker compose exec -T db pg_dump -U kb kb > backup/kb.sql
```

Nếu mất database, chạy lại `db:migrate`, `kb:import` với gói mới nhất của từng nguồn, rồi `kb:import-articles`.

Migration được gộp lại khi chuyển sang ba schema `dim`/`raw`/`curated`, nên database tạo trước thay đổi này không nâng cấp được bằng `db:migrate`: xoá volume (`docker compose down -v`), chạy `db:up`, `db:migrate`, `db:migrate:test`, rồi nhập lại như trên.

## Lưu ý

- Test chạy bằng `node:test` qua `tsx`, không dùng Vitest, vì chính sách Application Control của Windows có thể chặn file native của rolldown mà Vitest cần.
- `cacheComponents` đang bật. Mỗi route đọc database có `loading.tsx` riêng, nên mỗi request đều đọc dữ liệu mới. Thêm route đọc database thì thêm `loading.tsx` cho route đó.
- Mật khẩu Postgres `kb` chỉ dùng trên máy cá nhân. Trước khi tự host, đổi mật khẩu trong `docker-compose.yml` và `.env`.
