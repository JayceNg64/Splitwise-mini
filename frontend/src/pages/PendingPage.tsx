import { useState } from "react";

import { useDemo } from "../app/providers";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Empty,
  ErrorText,
  Field,
  Icon,
  Notice,
  PageTitle,
} from "../shared/ui";
import { resolveSettlement } from "../features/settlements/ledger";
import { money, dateLabel } from "../shared/lib/money";

export function PendingPage() {
  const { group, state, updateGroup, setNotice } = useDemo();
  const [selectedId, setSelectedId] = useState(
    group.settlements.find((s) => s.status === "pending")?.id ?? "",
  );
  const [statusFilter, setStatusFilter] = useState("all");
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState("");
  const selected = group.settlements.find((s) => s.id === selectedId);
  const names = (id: string) => group.members.find((m) => m.id === id)!.name;
  const stale = selected && selected.ledgerVersion !== group.version;
  const resolve = (status: "confirmed" | "rejected") => {
    try {
      if (!selected) return;
      updateGroup((g) =>
        resolveSettlement(
          g,
          selected.id,
          state.actorId,
          status,
          reason,
          reviewed ? group.version : undefined,
        ),
      );
      setError("");
      setRejecting(false);
      setReviewed(false);
      setNotice(
        status === "confirmed"
          ? "Đã xác nhận và cập nhật số dư."
          : "Đã từ chối. Số dư giữ nguyên.",
      );
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <>
      <PageTitle
        title="Giao dịch chờ"
        subtitle="Chỉ cập nhật sổ khi người nhận xác nhận giao dịch hoàn trả."
      >
        <Badge tone="amber" icon="Clock4">
          {group.settlements.filter((s) => s.status === "pending").length} ĐANG
          CHỜ
        </Badge>
      </PageTitle>
      <div className="columns">
        <Card
          title="Tất cả yêu cầu"
          subtitle="Sắp xếp mới nhất trước"
          action={
            <select
              className="input"
              style={{ width: 145 }}
              aria-label="Lọc trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Mọi trạng thái</option>
              <option value="pending">Đang chờ</option>
              <option value="confirmed">Đã xác nhận</option>
              <option value="rejected">Bị từ chối</option>
            </select>
          }
        >
          {group.settlements
            .filter((s) => statusFilter === "all" || s.status === statusFilter)
            .map((s) => (
              <button
                key={s.id}
                className={`request ${s.id === selectedId ? "selected" : ""}`}
                onClick={() => {
                  setSelectedId(s.id);
                  setError("");
                  setRejecting(false);
                  setReviewed(false);
                  setReason("");
                }}
              >
                <Avatar member={group.members.find((m) => m.id === s.from)!} />
                <div className="grow">
                  <p>
                    {names(s.from)} → {names(s.to)}
                  </p>
                  <small>{dateLabel(s.date)}</small>
                </div>
                <div className="request-right">
                  <p className="amount">{money(s.amountMinor)}</p>
                  <Badge
                    tone={
                      s.status === "pending"
                        ? "amber"
                        : s.status === "confirmed"
                          ? "green"
                          : "red"
                    }
                    icon={
                      s.status === "pending"
                        ? "Clock4"
                        : s.status === "rejected"
                          ? "CircleX"
                          : "CircleCheck"
                    }
                  >
                    {s.status === "pending"
                      ? `Chờ ${s.to === state.actorId ? "bạn" : names(s.to).split(" ")[0]} xác nhận`
                      : s.status === "confirmed"
                        ? "Đã xác nhận"
                        : "Bị từ chối"}
                  </Badge>
                </div>
              </button>
            ))}
          {!group.settlements.length && (
            <Empty>Chưa có giao dịch hoàn trả.</Empty>
          )}
        </Card>
        {selected ? (
          <Card>
            <div className="row between">
              <Badge
                tone={
                  selected.status === "pending"
                    ? "amber"
                    : selected.status === "confirmed"
                      ? "green"
                      : "red"
                }
              >
                {selected.status === "pending"
                  ? "CHỜ XÁC NHẬN"
                  : selected.status === "confirmed"
                    ? "ĐÃ XÁC NHẬN"
                    : "BỊ TỪ CHỐI"}
              </Badge>
              <Button
                variant="ghost"
                aria-label="Đóng chi tiết giao dịch"
                onClick={() => setSelectedId("")}
              >
                <Icon name="X" />
              </Button>
            </div>
            <h2 style={{ margin: "20px 0 8px" }}>
              {selected.status === "pending"
                ? `Bạn đã nhận ${money(selected.amountMinor)}?`
                : `Hoàn trả ${money(selected.amountMinor)}`}
            </h2>
            <p className="subtle" style={{ marginBottom: 18 }}>
              {names(selected.from)} khai báo đã chuyển cho {names(selected.to)}
              .
            </p>
            <div className="soft-row">
              <div className="row between">
                <Avatar
                  member={group.members.find((m) => m.id === selected.from)!}
                />
                <span className="subtle">{names(selected.from)}</span>
                <Icon name="ArrowRight" />
                <Avatar
                  member={group.members.find((m) => m.id === selected.to)!}
                />
                <span className="subtle">{names(selected.to)}</span>
              </div>
              <hr className="divider" />
              <div className="row between">
                <small>Số tiền</small>
                <h2>{money(selected.amountMinor)}</h2>
              </div>
              <small>GHI CHÚ</small>
              <p className="subtle">{selected.note || "Không có ghi chú."}</p>
              {selected.reason && <p>Lý do: {selected.reason}</p>}
              {selected.attachment && (
                <a
                  href={selected.attachment.data}
                  download={selected.attachment.name}
                  className="link-text"
                >
                  Tải ảnh đính kèm: {selected.attachment.name}
                </a>
              )}
            </div>
            {selected.status === "pending" && (
              <>
                <Notice title="Kiểm tra tài khoản ngân hàng">
                  Xác nhận sẽ tạo phiên bản sổ mới. Chỉ xác nhận khi bạn đã nhận
                  đúng số tiền.
                </Notice>
                {stale && (
                  <Notice
                    title="Sổ đã thay đổi từ khi khai báo"
                    tone="amber"
                    icon="TriangleAlert"
                  >
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={reviewed}
                        onChange={(e) => setReviewed(e.target.checked)}
                      />
                      Tôi đã kiểm tra lại giao dịch thực tế theo sổ #
                      {group.version}.
                    </label>
                  </Notice>
                )}
                {selected.to !== state.actorId ? (
                  <Notice title="Chờ người nhận xác nhận" tone="sand">
                    Trong bản demo, dùng bộ chọn thành viên ở đầu trang để
                    chuyển sang {names(selected.to)}.
                  </Notice>
                ) : (
                  <>
                    {rejecting && (
                      <Field label="Lý do từ chối">
                        <select
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        >
                          <option value="">Chọn lý do…</option>
                          <option>Chưa nhận tiền</option>
                          <option>Sai số tiền</option>
                        </select>
                      </Field>
                    )}
                    <ErrorText message={error} />
                    <div className="form-footer">
                      <Button
                        variant="danger"
                        icon="X1"
                        onClick={() =>
                          rejecting ? resolve("rejected") : setRejecting(true)
                        }
                      >
                        {rejecting ? "Xác nhận từ chối" : "Từ chối"}
                      </Button>
                      <Button
                        icon="Check"
                        disabled={!!stale && !reviewed}
                        onClick={() => resolve("confirmed")}
                      >
                        Đã nhận tiền
                      </Button>
                    </div>
                  </>
                )}
              </>
            )}
          </Card>
        ) : (
          <Card>
            <Empty>Chọn một giao dịch để xem chi tiết.</Empty>
          </Card>
        )}
      </div>
    </>
  );
}
