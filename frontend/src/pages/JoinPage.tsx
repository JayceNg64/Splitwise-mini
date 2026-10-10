import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../app/providers";
import { Button, Card, ErrorText, PageTitle } from "../shared/ui";
export function JoinPage() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token") || "";
  const { user, acceptInvitation } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  return (
    <>
      <PageTitle
        title="Tham gia nhóm"
        subtitle="Nhận lời mời bằng đúng tài khoản email được mời."
      />
      <Card title="Xác nhận tham gia">
        <p>Bạn đang đăng nhập bằng {user?.email}.</p>
        <ErrorText message={error} />
        {!/^[A-Za-z0-9_-]{43}$/.test(token) ? (
          <p>Liên kết không hợp lệ. Hãy yêu cầu chủ nhóm gửi lại.</p>
        ) : (
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                const result = await acceptInvitation(token);
                navigate(`/groups/${result.groupId}/members`, {
                  replace: true,
                });
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Đang tham gia…" : "Chấp nhận lời mời"}
          </Button>
        )}
        <Link className="button ghost" to="/groups">
          Về danh sách nhóm
        </Link>
      </Card>
    </>
  );
}
