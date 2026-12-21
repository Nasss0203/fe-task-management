# Taskmanly · Web người dùng (Next.js)

Giao diện cho người dùng cuối của Taskmanly: soạn trang theo block, database dạng bảng, cộng tác thời gian thực, chia sẻ và xuất bản trang, marketplace template, thanh toán gói và trợ lý AI. Mọi dữ liệu và quy tắc nghiệp vụ nằm ở backend; web này chỉ gọi API.

| Kho | Vai trò |
|---|---|
| [be-task-management](https://github.com/Nasss0203/be-task-management) | Backend NestJS, nguồn sự thật cho dữ liệu và quyền |
| **fe-task-management** (kho này) | Web người dùng |
| [admin-task](https://github.com/Nasss0203/admin-task) | Web quản trị |
| [ai-taskmanly](https://github.com/Nasss0203/ai-taskmanly) | Dịch vụ AI nội bộ, chỉ backend gọi |

**Bản đang chạy:** https://taskmanly-staging.vercel.app

## Mục lục

1. [Vị trí trong hệ thống](#1-vị-trí-trong-hệ-thống)
2. [Kiến trúc mã nguồn](#2-kiến-trúc-mã-nguồn)
3. [Các màn hình](#3-các-màn-hình)
4. [Công nghệ](#4-công-nghệ)
5. [Chạy trên máy](#5-chạy-trên-máy)
6. [Kiểm thử](#6-kiểm-thử)
7. [CI/CD và triển khai](#7-cicd-và-triển-khai)

## 1. Vị trí trong hệ thống

```mermaid
flowchart LR
    U[Trình duyệt] --> V[Next.js trên Vercel]
    V -- rewrite /api/* cùng origin --> CF[CloudFront] --> BE[Backend NestJS]
    U -- Socket.IO --> CF
    BE --> AI[Dịch vụ AI]
```

- **Gọi API cùng origin.** Khi đặt `API_PROXY_TARGET`, Next.js rewrite `/api/*` sang backend, nên cookie refresh token (HttpOnly) là cookie cùng site. `src/shared/api/api-client.ts` gửi kèm cookie, tự làm mới access token khi nhận 401, và gộp các lượt làm mới chạy đồng thời thành một.
- **Realtime.** `src/shared/realtime/` giữ một kết nối Socket.IO; mỗi màn hình tham gia room của trang, database hay workspace qua hook `useRealtimeRoom`, rồi làm mới cache TanStack Query khi có sự kiện.
- **Trang công khai theo subdomain.** `src/proxy.ts` đọc host của request; nếu là subdomain của một site đã xuất bản thì chuyển sang route `/public/[subdomain]`.
- **Bảo mật trình duyệt.** `next.config.ts` đặt Content-Security-Policy, `X-Content-Type-Options` và `Permissions-Policy` cho mọi trang.

Sơ đồ hạ tầng đầy đủ nằm ở [README của backend](https://github.com/Nasss0203/be-task-management#1-kiến-trúc-hệ-thống).

## 2. Kiến trúc mã nguồn

Mã nguồn tổ chức theo **Feature-Sliced Design**: mỗi tầng chỉ import tầng thấp hơn (hiện còn 2 tệp trong `entities/` import ngược lên tầng trên).

```text
src/
├── app/        # App Router của Next.js: route, layout, trang lỗi
├── widgets/    # khối giao diện lớn ghép từ nhiều feature (sidebar, trình soạn block, khung chat AI…)
├── features/   # một hành động người dùng có giá trị nghiệp vụ (chia sẻ trang, mua template, mời thành viên…)
├── entities/   # đối tượng nghiệp vụ: api, model (kiểu, hook TanStack Query), ui hiển thị
├── shared/     # api client, realtime, ui dùng chung (shadcn/ui), hook, tiện ích
├── providers/  # QueryClient, theme
├── i18n/       # cấu hình next-intl
└── proxy.ts    # định tuyến subdomain của trang công khai
messages/       # bản dịch vi.json, en.json
```

**Thứ tự phụ thuộc:** `app → widgets → features → entities → shared`.

**Tách lớp trong một entity** (ví dụ `src/entities/page/`):

| Thư mục | Việc làm |
|---|---|
| `api/` | Hàm gọi REST, không giữ state |
| `model/` | Kiểu dữ liệu, query key, hook `useQuery`/`useMutation` |
| `lib/` | Hàm thuần xử lý dữ liệu |
| `ui/` | Component hiển thị, không gọi API trực tiếp |

Hiện có 23 entity (page, page-block, database, workspace, teamspace, billing, template, creator, ai-assistant…), 21 feature và 21 widget.

## 3. Các màn hình

| Nhóm route | Màn hình |
|---|---|
| `(landing)` | Trang giới thiệu, tính năng, AI, bảng giá, marketplace, template, creator, liên hệ, điều khoản, chính sách |
| `(auth)` | Đăng ký, đăng nhập, đăng nhập Google, xác minh email, quên và đặt lại mật khẩu, kích hoạt tài khoản quản trị |
| `(dashboard)` | Trang chủ workspace, trang soạn block, database, teamspace, chia sẻ, lời mời, thanh toán gói |
| `(creator)` | Khu vực creator: hồ sơ, template đang bán, thống kê |
| `(public)` | Trang đã xuất bản, xem qua subdomain |
| `(preview)` | Xem trước template |
| `internal` | Trang để backend render ảnh xem trước template |

Giao diện có hai ngôn ngữ Việt và Anh, chế độ sáng và tối, và trang Hướng dẫn với tour từng bước (driver.js).

## 4. Công nghệ

| Lĩnh vực | Thư viện |
|---|---|
| Nền tảng | Next.js 16 (App Router), React 19, TypeScript 5 |
| Dữ liệu | TanStack Query, Axios, Zustand |
| Giao diện | Tailwind CSS 4, shadcn/ui (Radix UI, Base UI), lucide-react, sonner |
| Form | react-hook-form, Zod |
| Soạn thảo | dnd-kit (kéo thả block), CodeMirror (block code), Mermaid (sơ đồ) |
| Bảng, lịch, biểu đồ | TanStack Table và Virtual, FullCalendar, Recharts |
| Realtime | socket.io-client |
| Đa ngôn ngữ | next-intl |

## 5. Chạy trên máy

**Cần có:** Node.js 22 và backend đang chạy (xem [README backend](https://github.com/Nasss0203/be-task-management#5-chạy-trên-máy)).

```bash
npm install
cp .env.example .env      # rồi điền giá trị
npm run dev               # http://localhost:3000
```

| Biến | Ý nghĩa |
|---|---|
| `NEXT_PUBLIC_API_URL` | Địa chỉ gốc của API mà trình duyệt gọi |
| `NEXT_PUBLIC_REALTIME_URL` | Địa chỉ Socket.IO |
| `NEXT_PUBLIC_APP_DOMAIN` | Domain gốc, dùng để nhận ra subdomain của trang công khai |
| `NEXT_PUBLIC_ADMIN_URL` | Địa chỉ web quản trị |
| `NEXT_PUBLIC_AI_EXTERNAL_PROVIDER` | Đặt `gemini` để khung chat AI báo cho người dùng biết nội dung được gửi tới dịch vụ bên ngoài |
| `NEXT_PUBLIC_USER_GUIDE_ENABLED` | Bật trang Hướng dẫn |
| `API_PROXY_TARGET` | Chỉ dùng phía server: địa chỉ HTTPS của backend để rewrite `/api/*` |

## 6. Kiểm thử

```bash
npm run test:run         # Vitest: unit, hook, component, integration trong tests/
npm run test:coverage    # kèm độ phủ, xuất ra coverage/
npm run lint             # ESLint
npm run test:e2e         # Playwright
```

- `tests/` gồm `unit/`, `hooks/`, `components/`, `integration/`, dùng Testing Library.
- `npm run test:e2e` (`e2e/run.mjs`) tự khởi động backend ở thư mục `../be-task-management` với database `taskmanly_e2e_test`, một Redis tạm trong Docker và web ở cổng 3100, rồi chạy Playwright. Cần Docker Desktop và PostgreSQL trên máy; lệnh từ chối chạy nếu cổng 3100, 6380 hoặc 8081 đang bận.
- Kịch bản E2E: `e2e/ui/` (đăng nhập, trang, database, chia sẻ, bảng giá, template, cộng tác realtime…) và `e2e/api/` (phân quyền).
- Lỗi lint cũ được ghi trong `eslint-suppressions.json`; phân tích tĩnh trên SonarQube Cloud.

## 7. CI/CD và triển khai

Workflow `.github/workflows/ci.yml`:

| Job | Chạy khi | Việc làm |
|---|---|---|
| Lint, type check, test, build and audit | Push lên `main`, `refactor/ui`, `develop-v2`, tag `v*.*.*`; pull request vào `main`, `develop-v2` | ESLint, sinh kiểu Next.js, `tsc`, Vitest có độ phủ, build, kiểm script tag, `npm audit` |
| SonarQube Cloud analysis | Sau job trên, bỏ qua khi chạy theo tag | Gửi độ phủ lên SonarQube Cloud |
| Deploy staging preview to Vercel | Push lên `develop-v2` | Triển khai bản xem trước (không phải Production) |
| Deploy to Vercel | Tag `vX.Y.Z` trên `main`, sau khi CI xanh | Kéo cấu hình Vercel, build và triển khai Production bằng Vercel CLI |

Vercel không tự triển khai theo nhánh (`"git": { "deploymentEnabled": false }` trong `vercel.json`); chỉ tag phiên bản mới lên Production.

```bash
git tag vX.Y.Z origin/main
git push origin vX.Y.Z
```
