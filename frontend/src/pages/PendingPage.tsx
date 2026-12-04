import { Select } from "../shared/ui/Select";
import { useState } from "react";

import { useApp } from "../app/providers";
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
import { downloadApi } from "../shared/lib/api";
import { money, dateLabel } from "../shared/lib/money";

export function PendingPage() {
  const { group, state, resolveSettlement, adjustSettlement, setNotice } =
    useApp();
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState(
    group.settlements.find((s) => s.status === "pending")?.id ?? "",
  );
  const [statusFilter, setStatusFilter] = useState("all");
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reviewed, setReviewed] = useState<number | null>(null);
  const [error, setError] = useState("");
  const selected = group.settlements.find((s) => s.id === selectedId);
  const names = (id: string) => group.members.find((m) => m.id === id)!.name;
  const stale = selected && selected.ledgerVersion !== group.version;
  const resolve = async (status: "confirmed" | "rejected") => {
    if (busy) return;
    setBusy(true);
    try {
      if (!selected) return;
      await resolveSettlement(selected.id, status, reason, group.version);
      setError("");
      setRejecting(false);
      setReviewed(null);
      setNotice(
        status === "confirmed"
          ? "Đã xác nhận và cập nhật số dư."
          : "Đã từ chối. Số dư giữ nguyên.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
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
      <ErrorText message={error} />
      <div className="columns">
        <Card
          title="Tất cả yêu cầu"
          subtitle="Sắp xếp mới nhất trước"
          action={
            <Select
              className="input"
              style={{ width: 220, maxWidth: "100%", marginLeft: "auto" }}
              aria-label="Lọc trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Mọi trạng thái</option>
              <option value="pending">Đang chờ</option>
              <option value="confirmed">Đã xác nhận</option>
              <option value="rejected">Bị từ chối</option>
              <option value="canceled">Đã hủy</option>
            </Select>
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
                  setReviewed(null);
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
                    {s.adjusted
                      ? "Đã điều chỉnh"
                      : s.status === "canceled"
                        ? "Đã hủy"
                        : s.status === "pending"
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
                {selected.adjusted
                  ? "ĐÃ ĐIỀU CHỈNH"
                  : selected.status === "canceled"
                    ? "ĐÃ HỦY"
                    : selected.status === "pending"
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
              {selected.attachmentId && (
                <Button
                  onClick={() =>
                    void downloadApi(
                      `/groups/${group.id}/attachments/${selected.attachmentId}`,
                      `anh-hoan-tra-${selected.id}`,
                    ).catch((e) => setError(e.message))
                  }
                >
                  Tải ảnh đính kèm
                </Button>
              )}
            </div>
            {!group.archived &&
              group.members.find((m) => m.id === state.actorId)?.role !==
                "viewer" &&
              [selected.from, selected.to].includes(state.actorId) && (
                <Card title="Hủy hoặc điều chỉnh dữ liệu">
                  <Field label="Lý do hủy hoặc điều chỉnh">
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </Field>
                  {selected.adjustment && (
                    <p>
                      Yêu cầu: {selected.adjustment.reason} ·{" "}
                      {selected.adjustment.status} ·{" "}
                      {selected.adjustment.resolutionReason}
                    </p>
                  )}
                  {selected.adjusted && (
                    <Notice title="Bản gốc được giữ để đối chiếu">
                      Tác động hoàn trả đã được hai bên đồng thuận vô hiệu hóa.
                      Đây là điều chỉnh dữ liệu, không phải chuyển tiền mới.
                    </Notice>
                  )}
                  {(
                    (selected.status === "pending" &&
                    selected.from === state.actorId
                      ? ["cancel"]
                      : selected.status === "confirmed" && !selected.adjusted
                        ? selected.adjustment?.status === "pending"
                          ? selected.adjustment.requestedBy === state.actorId
                            ? ["withdraw"]
                            : ["approve", "reject"]
                          : ["request"]
                        : []) as (
                      "cancel" | "request" | "approve" | "reject" | "withdraw"
                    )[]
                  ).map((action) => (
                    <Button
                      key={action}
                      disabled={
                        busy || (action !== "approve" && !reason.trim())
                      }
                      onClick={async () => {
                        setBusy(true);
                        setError("");
                        try {
                          await adjustSettlement(
                            selected.id,
                            action,
                            reason,
                            selected.adjustment?.id,
                          );
                          setNotice("Đã ghi nhận quyết định điều chỉnh.");
                        } catch (e) {
                          setError((e as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {
                        {
                          cancel: "Hủy khai báo",
                          request: "Yêu cầu điều chỉnh",
                          approve: "Đồng ý điều chỉnh",
                          reject: "Từ chối điều chỉnh",
                          withdraw: "Rút yêu cầu điều chỉnh",
                        }[action]
                      }
                    </Button>
                  ))}
                </Card>
              )}
            {selected.status === "pending" &&
              !group.archived &&
              group.members.find((m) => m.id === state.actorId)?.role !==
                "viewer" && (
                <>
                  <Notice title="Kiểm tra tài khoản ngân hàng">
                    Xác nhận sẽ tạo phiên bản sổ mới. Chỉ xác nhận khi bạn đã
                    nhận đúng số tiền.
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
                          checked={reviewed === group.version}
                          onChange={(e) =>
                            setReviewed(e.target.checked ? group.version : null)
                          }
                        />
                        Tôi đã kiểm tra lại giao dịch thực tế theo sổ #
                        {group.version}.
                      </label>
                    </Notice>
                  )}
                  {selected.to !== state.actorId ? (
                    <Notice title="Chờ người nhận xác nhận" tone="sand">
                      Chỉ {names(selected.to)} được xác nhận bằng tài khoản của
                      mình.
                    </Notice>
                  ) : (
                    <>
                      {rejecting && (
                        <Field label="Lý do từ chối">
                          <Select
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                          >
                            <option value="">Chọn lý do…</option>
                            <option>Chưa nhận tiền</option>
                            <option>Sai số tiền</option>
                          </Select>
                        </Field>
                      )}
                      <div className="form-footer">
                        <Button
                          variant="danger"
                          disabled={busy || (rejecting && !reason)}
                          icon="X1"
                          onClick={() =>
                            rejecting ? resolve("rejected") : setRejecting(true)
                          }
                        >
                          {rejecting ? "Xác nhận từ chối" : "Từ chối"}
                        </Button>
                        <Button
                          icon="Check"
                          disabled={
                            busy || (!!stale && reviewed !== group.version)
                          }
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
