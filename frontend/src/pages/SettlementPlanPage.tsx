import { Select } from "../shared/ui/Select";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../app/providers";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Icon,
  Notice,
  PageTitle,
} from "../shared/ui";
import { useApi } from "../shared/lib/useApi";
import type { Plan } from "../../../src/settlement.mjs";
import { money } from "../shared/lib/money";

type Transfer = { from: string; to: string; amountMinor: number };
function Person({ id, debtor = false }: { id: string; debtor?: boolean }) {
  const { group } = useApp();
  const m = group.members.find((m) => m.id === id)!;
  return (
    <div className="person">
      <Avatar member={m} />
      <div>
        <p>{m.name}</p>
        <Badge
          tone={debtor ? "red" : "green"}
          icon={debtor ? "ArrowUpRight" : "ArrowDownLeft"}
        >
          {debtor ? "ĐANG NỢ" : "CÒN ĐƯỢC NHẬN"}
        </Badge>
      </div>
    </div>
  );
}
export function SettlementPlanPage({
  collector = false,
}: {
  collector?: boolean;
}) {
  const { group, state, setNotice, refresh } = useApp();
  const [collectorId, setCollectorId] = useState("");
  const base = `/groups/${group.id}`;
  const directResult = useApi<Plan & { ledgerVersion: number }>(
    `/groups/${group.id}/settlements/plan`,
    group.revision ?? group.version,
  );
  const collectorResult = useApi<Plan & { ledgerVersion: number }>(
    collector && collectorId
      ? `/groups/${group.id}/settlements/plan?mode=collector&collectorId=${collectorId}`
      : null,
    group.revision ?? group.version,
  );
  const result = collector && collectorId ? collectorResult : directResult;
  const direct = directResult.data;
  const plan = result.data;
  const pending = group.settlements.filter((s) => s.status === "pending");
  if (result.error || directResult.error)
    return (
      <Card title="Chưa tải được phương án">
        <p role="alert">{result.error || directResult.error}</p>
        <Button
          onClick={() => {
            result.retry();
            directResult.retry();
          }}
        >
          Thử lại
        </Button>
      </Card>
    );
  if (!plan || !direct)
    return (
      <Card>
        <p role="status">Đang tính phương án…</p>
      </Card>
    );
  if (plan.ledgerVersion !== group.version)
    return (
      <Card title="Sổ đã có thay đổi">
        <Button
          onClick={() => void refresh().catch((e) => setNotice(e.message))}
        >
          Tải sổ mới
        </Button>
      </Card>
    );
  const collectorData = plan.collector;
  const selected = group.members.find((m) => m.id === collectorId);
  const exportPlan = () => {
    const text = `${group.name} · Phiên bản sổ #${group.version}\n${(plan.transfers as Transfer[]).map((t) => `${group.members.find((m) => m.id === t.from)?.name} → ${group.members.find((m) => m.id === t.to)?.name}: ${money(t.amountMinor)}`).join("\n")}`;
    navigator.clipboard
      .writeText(text)
      .then(() =>
        setNotice("Đã sao chép phương án. Bạn có thể tự gửi cho nhóm."),
      )
      .catch(() =>
        setNotice(
          "Trình duyệt không cho sao chép. Vui lòng chọn và sao chép nội dung phương án.",
        ),
      );
  };
  return (
    <>
      <PageTitle
        title="Gợi ý hoàn trả"
        subtitle={
          collector
            ? "Thu và phân phối qua một đầu mối để dễ điều phối."
            : `Tối ưu số lần chuyển trong phạm vi nhóm ${group.name}.`
        }
      >
        <Badge icon={collector ? "BookOpen1" : "Route"}>
          PHIÊN BẢN SỔ #{group.version}
        </Badge>
      </PageTitle>
      <div className="mode-switch">
        <Link to={`${base}/settlements`} className={!collector ? "active" : ""}>
          <Icon name="Shuffle" />
          <div>
            Ít lần chuyển nhất
            <small>
              {!collector
                ? "Đang chọn"
                : `${direct.transactionCount} lần chuyển`}
            </small>
          </div>
        </Link>
        <Link
          to={`${base}/settlements/collector`}
          className={collector ? "active" : ""}
        >
          <Icon name="Combine" />
          <div>
            Gom về một người<small>{collector ? "Đang chọn" : "2 bước"}</small>
          </div>
        </Link>
      </div>
      {pending.length > 0 && (
        <Notice
          title={`${pending.length} giao dịch đang chờ xác nhận`}
          tone="amber"
          icon="TriangleAlert"
        >
          Số dư chưa trừ các khoản đang chờ.{" "}
          <Link to={`${base}/pending`}>
            <u>Xử lý giao dịch chờ</u>
          </Link>{" "}
          trước khi thực hiện đề xuất mới.
        </Notice>
      )}
      {group.version > 18 && (
        <Notice
          title="Phương án đã được tính lại"
          tone="amber"
          icon="TriangleAlert"
        >
          Sổ hiện tại ở phiên bản #{group.version}. Các khoản hoàn trả đã xác
          nhận vẫn được giữ nguyên.
        </Notice>
      )}
      {collector ? (
        <>
          <Card title="Chọn người gom tiền" className="collector-picker">
            <Field label="Thành viên gom tiền">
              <Select
                value={collectorId}
                onChange={(e) => setCollectorId(e.target.value)}
              >
                <option value="">Chọn một thành viên…</option>
                {group.members
                  .filter((m) => !m.inactive && m.role !== "viewer")
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </Select>
            </Field>
          </Card>
          {selected && collectorData ? (
            <>
              <Notice title={`${selected.name} là người gom tiền`}>
                Phương án tối ưu với người gom đã chọn. Phần giữ lại:{" "}
                {money(collectorData.keepMinor)}. Phần chi vượt thu còn lại:{" "}
                {money(collectorData.fundingRequiredMinor)}.
              </Notice>
              <div className="columns equal">
                {plan.phases?.map(
                  (
                    phase: { phase: string; transfers: Transfer[] },
                    i: number,
                  ) => (
                    <Card
                      key={phase.phase}
                      title={
                        i === 0
                          ? `Thu tiền về ${selected.name}`
                          : `${selected.name} phân phối cho chủ nợ`
                      }
                      subtitle={
                        i === 0
                          ? "Hoàn tất các khoản thu trước khi sang bước phân phối."
                          : "Chỉ chuyển khi đã kiểm tra có đủ tiền thực tế."
                      }
                      action={
                        <Badge tone={i === 0 ? "cyan" : "green"}>
                          BƯỚC {i + 1}
                        </Badge>
                      }
                    >
                      {phase.transfers.map((t) => (
                        <div className="soft-row row" key={`${t.from}-${t.to}`}>
                          <Avatar
                            member={group.members.find(
                              (m) => m.id === (i === 0 ? t.from : t.to),
                            )!}
                          />
                          <div className="grow">
                            <p style={{ fontSize: 16 }}>
                              {group.members.find((m) => m.id === t.from)?.name}{" "}
                              → {group.members.find((m) => m.id === t.to)?.name}
                            </p>
                            <small>
                              {i === 0
                                ? "Chuyển cho người gom"
                                : "Nhận từ người gom"}
                            </small>
                          </div>
                          <span className="amount">{money(t.amountMinor)}</span>
                        </div>
                      ))}
                      {!phase.transfers.length && (
                        <Empty>
                          Không có khoản {i === 0 ? "thu" : "phân phối"} còn
                          lại.
                        </Empty>
                      )}
                      {i === 1 &&
                        (plan.phases?.[0]?.transfers.length ?? 0) > 0 && (
                          <Notice
                            title="Đang chờ bước thu tiền"
                            tone="sand"
                            icon="Lock"
                          >
                            Tránh phân phối trước khi tiền đã về đủ.
                          </Notice>
                        )}
                      <hr className="divider" />
                      <div className="row between">
                        <span>Tổng {i === 0 ? "cần thu" : "cần chuyển"}</span>
                        <strong>
                          {money(
                            i === 0
                              ? collectorData.receiveMinor
                              : collectorData.sendMinor,
                          )}
                        </strong>
                      </div>
                    </Card>
                  ),
                )}
              </div>
              <div className="form-footer">
                <Button icon="Send" onClick={exportPlan}>
                  Sao chép kế hoạch cho nhóm
                </Button>
              </div>
            </>
          ) : (
            <Empty>Chọn người gom để xem hai bước thu và phân phối.</Empty>
          )}
        </>
      ) : (
        <div className="columns wide">
          <Card
            title={`${plan.transactionCount} lần chuyển để cân bằng`}
            subtitle={`Tổng luân chuyển ${money((plan.transfers as Transfer[]).reduce((a, t) => a + t.amountMinor, 0))} · không thay đổi số dư ròng`}
            action={
              <Badge icon="Sparkles">
                {plan.optimal ? "TỐI ƯU TOÀN NHÓM" : "PHƯƠNG ÁN GỢI Ý"}
              </Badge>
            }
          >
            {(plan.transfers as Transfer[]).map((t, i) => (
              <div className="transfer" key={`${t.from}-${t.to}`}>
                <span className="index">{i + 1}</span>
                <Person id={t.from} debtor />
                <Icon name="ArrowRight" />
                <Person id={t.to} />
                <Link
                  className="amount"
                  title="Khai báo hoàn trả"
                  to={
                    t.from === state.actorId
                      ? `${base}/settlements/new?from=${t.from}&to=${t.to}&amount=${t.amountMinor}`
                      : `${base}/members`
                  }
                >
                  {money(t.amountMinor)}
                </Link>
              </div>
            ))}
            {plan.transactionCount === 0 && (
              <Empty>Mọi người đã cân bằng. Không cần hoàn trả thêm.</Empty>
            )}
            <hr className="divider" />
            <div className="row between">
              <small>Người nhận xác nhận từng giao dịch thực tế.</small>
              <Button icon="Send" onClick={exportPlan}>
                Sao chép gợi ý
              </Button>
            </div>
          </Card>
          <div className="stack">
            <Card title="Trạng thái tối ưu">
              <Badge icon="ShieldCheck">
                {plan.optimal ? "ĐÃ CHỨNG MINH TỐI ƯU" : "CHƯA CHỨNG NHẬN"}
              </Badge>
              <dl className="key-values">
                <div>
                  <dt>Phạm vi</dt>
                  <dd>Toàn nhóm</dd>
                </div>
                <div>
                  <dt>Phiên bản sổ</dt>
                  <dd>#{group.version}</dd>
                </div>
                <div>
                  <dt>Mục tiêu</dt>
                  <dd>Ít lần chuyển nhất</dd>
                </div>
                <div>
                  <dt>Ràng buộc</dt>
                  <dd>VND nguyên đồng</dd>
                </div>
              </dl>
            </Card>
            <Link className="button" to={`${base}/settlements/new`}>
              Khai báo hoàn trả
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
