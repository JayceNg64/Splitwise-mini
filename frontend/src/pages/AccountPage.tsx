import { useRef, useState } from "react";
import { useApp } from "../app/providers";
import { Card, ErrorText, Field, Notice, PageTitle } from "../shared/ui";
import "../styles/account.css";

type Preferences = { name: string; avatar: string; expenses: boolean; settlements: boolean };
function readPreferences(id: string, name: string): Preferences {
  const defaults = { name, avatar: "", expenses: true, settlements: true };
  try {
    const value = JSON.parse(localStorage.getItem(`splitwise.account.${id}`) || "null");
    if (!value) return defaults;
    return { name: typeof value.name === "string" ? value.name : name,
      avatar: typeof value.avatar === "string" && /^data:image\/(png|jpeg);base64,/.test(value.avatar) ? value.avatar : "",
      expenses: typeof value.expenses === "boolean" ? value.expenses : true,
      settlements: typeof value.settlements === "boolean" ? value.settlements : true };
  } catch { return defaults; }
}
export function AccountPage() {
  const { user } = useApp();
  return user ? <AccountForm key={user.id} id={user.id} name={user.name} email={user.email} guest={user.guest} /> : null;
}
function AccountForm({ id, name, email, guest }: { id: string; name: string; email: string; guest?: boolean }) {
  const { setNotice } = useApp();
  const [saved, setSaved] = useState(() => readPreferences(id, name));
  const [draft, setDraft] = useState(saved);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  return <>
    <PageTitle title="Tài khoản" subtitle="Cập nhật thông tin cá nhân và tùy chọn thông báo của bạn." />
    <form className="account-grid" onSubmit={e => {
      e.preventDefault();
      const clean = { ...draft, name: draft.name.trim() };
      if (!clean.name) { setError("Vui lòng nhập tên hiển thị."); return; }
      try {
        localStorage.setItem(`splitwise.account.${id}`, JSON.stringify(clean));
        setSaved(clean); setDraft(clean); setError("");
        setNotice("Đã lưu tùy chỉnh tài khoản trên trình duyệt này.");
      } catch { setError("Không thể lưu tùy chỉnh. Bộ nhớ trình duyệt có thể đã đầy."); }
    }}>
      <div className="account-main">
        <Card title="Thông tin cá nhân" subtitle="Tên và ảnh đại diện của bạn.">
          <div className="profile-upload">
            <span className="profile-avatar">{draft.avatar ? <img src={draft.avatar} alt="Ảnh đại diện của bạn" /> : draft.name.trim().slice(0, 1).toUpperCase()}</span>
            <div><button className="button secondary" type="button" disabled={reading} onClick={() => upload.current?.click()}>{reading ? "Đang đọc ảnh…" : "Thay ảnh đại diện"}</button><small>JPG hoặc PNG · tối đa 2 MB</small></div>
            <input ref={upload} type="file" accept="image/jpeg,image/png" hidden aria-label="Chọn ảnh đại diện" onChange={async e => {
              const file = e.target.files?.[0]; e.target.value = "";
              if (!file) return;
              if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 2 * 1024 * 1024) { setError("Chọn ảnh JPG hoặc PNG có dung lượng tối đa 2 MB."); return; }
              setReading(true); setError("");
              try {
                const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
                await new Promise<void>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(); image.onerror = reject; image.src = data; });
                setDraft(current => ({ ...current, avatar: data }));
              } catch { setError("Không đọc được ảnh. Vui lòng chọn ảnh khác."); }
              finally { setReading(false); }
            }} />
          </div>
          <Field label="Tên hiển thị"><input value={draft.name} maxLength={100} required autoComplete="name" onChange={e => setDraft({ ...draft, name: e.target.value })} /></Field>
          <Notice title="Thông tin thay đổi, lịch sử vẫn giữ nguyên">Đổi tên hoặc ảnh đại diện không làm thay đổi ID thành viên, số dư hay lịch sử chi phí của bạn.</Notice>
        </Card>
        <Card title="Thông báo email" subtitle={guest ? "Liên kết email để nhận thông báo." : `Gửi thông báo đến ${email}.`}>
          {([{ key: "expenses", label: "Có khoản chi mới", description: "Nhận email khi có khoản chi mới trong nhóm của bạn." }, { key: "settlements", label: "Có hoàn trả cần xác nhận", description: "Nhận email khi có giao dịch hoàn trả đang chờ bạn xác nhận." }] as const).map(item => <label className="preference-row" key={item.key}><span>{item.label}<small>{item.description}</small></span><input type="checkbox" role="switch" aria-label={item.label} checked={draft[item.key]} onChange={e => setDraft({ ...draft, [item.key]: e.target.checked })} /><span className="preference-switch" aria-hidden="true" /></label>)}
        </Card>
        <ErrorText message={error} />
        <div className="profile-save"><small>Thay đổi sẽ được áp dụng sau khi lưu.</small><button className="button" disabled={!dirty || reading} type="submit">Lưu thay đổi</button></div>
        <p className="profile-local-note">Tùy chỉnh hiện chỉ lưu trên trình duyệt này. Tên và ảnh chưa đồng bộ vào nhóm; tùy chọn email chưa kết nối dịch vụ gửi thông báo.</p>
      </div>
      <div className="account-aside">
        <Card title="Thông tin đăng nhập">
          <Field label="Email đăng nhập" hint="Email dùng để đăng nhập, không chỉnh sửa tại đây."><input readOnly value={guest ? "Phiên khách — chưa liên kết email" : email} /></Field>
          <p>Phương thức đăng nhập</p>
          <div className="login-method"><span className="method-symbol">G</span><div>Google<small>Liên kết được quản lý khi đăng nhập</small></div></div>
          <div className="login-method"><span className="method-symbol">@</span><div>Email OTP<small>Nhận mã một lần qua email</small></div></div>
          <p className="muted account-login-note">Bạn đăng nhập bằng Google hoặc mã OTP, không cần mật khẩu.</p>
        </Card>
        <section className="account-role-note"><h2>Quyền được thiết lập theo từng nhóm</h2><p>Người xem, Thành viên và Người quản lý là vai trò trong từng nhóm, không phải quyền của toàn tài khoản.</p><p>Xem vai trò của bạn tại Thành viên & quyền của nhóm đó.</p></section>
      </div>
    </form>
  </>;
}
