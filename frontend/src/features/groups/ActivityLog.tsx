import { Link } from "react-router-dom";
import { activityLabel, type Activity } from "./api";
import type { Group } from "./types";
import { money } from "../../shared/lib/money";
type Snapshot = {
  title?: string;
  amountMinor?: number;
  date?: string;
  status?: string;
  canceled?: boolean;
  effective?: boolean;
  adjusted?: boolean;
  payers?: { memberId: string; amountMinor: number }[];
  shares?: { memberId: string; amountMinor: number }[];
  proposal?: { reason?: string; rejectionReason?: string; data?: Snapshot };
  adjustment?: { reason?: string; resolutionReason?: string };
};
function RecordSummary({ value, group }: { value: Snapshot; group: Group }) {
  const member = (id: string) =>
    group.members.find((m) => m.id === id)?.name ?? id;
  return (
    <div>
      <p>
        {value.title}{" "}
        {value.amountMinor !== undefined ? money(value.amountMinor) : ""}{" "}
        {value.date}
      </p>
      {(value.payers || value.shares) && (
        <table>
          <thead>
            <tr>
              <th>Thành viên</th>
              <th>Đã trả</th>
              <th>Phần chịu</th>
            </tr>
          </thead>
          <tbody>
            {[
              ...new Set(
                [...(value.payers ?? []), ...(value.shares ?? [])].map(
                  (p) => p.memberId,
                ),
              ),
            ].map((id) => (
              <tr key={id}>
                <td>{member(id)}</td>
                <td>
                  {money(
                    value.payers?.find((p) => p.memberId === id)?.amountMinor ??
                      0,
                  )}
                </td>
                <td>
                  {money(
                    value.shares?.find((p) => p.memberId === id)?.amountMinor ??
                      0,
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p>
        {value.canceled
          ? "Đã hủy"
          : value.adjusted
            ? "Đã điều chỉnh"
            : value.effective === false
              ? "Chưa có hiệu lực"
              : ""}
      </p>
      <p>
        {value.proposal?.reason ?? value.adjustment?.reason}{" "}
        {value.proposal?.rejectionReason ?? value.adjustment?.resolutionReason}
      </p>
    </div>
  );
}
export function ActivityLog({
  entries,
  group,
}: {
  entries: Activity[];
  group: Group;
}) {
  return (
    <div>
      {entries.map((entry) => {
        const d = entry.details ?? {},
          before = d.before as Snapshot | undefined,
          after = d.after as Snapshot | undefined;
        return (
          <details key={entry.id}>
            <summary>{activityLabel(entry)}</summary>
            <p>
              Người thực hiện:{" "}
              {group.members.find((m) => m.userId === entry.actorId)?.name ??
                "Thành viên"}
            </p>
            {typeof d.reason === "string" && <p>Lý do: {d.reason}</p>}
            {entry.action.startsWith("expense.") ? (
              <Link to={`/groups/${group.id}/expenses/${entry.entityId}`}>
                Xem khoản chi gốc
              </Link>
            ) : entry.action.startsWith("settlement.") ? (
              <Link to={`/groups/${group.id}/pending`}>Xem giao dịch gốc</Link>
            ) : null}
            {before && (
              <>
                <h4>Trước thay đổi</h4>
                <RecordSummary value={before} group={group} />
              </>
            )}
            {after && (
              <>
                <h4>Sau thay đổi</h4>
                <RecordSummary value={after} group={group} />
                {after.proposal?.data && (
                  <>
                    <h4>Nội dung đề xuất</h4>
                    <RecordSummary value={after.proposal.data} group={group} />
                  </>
                )}
              </>
            )}
          </details>
        );
      })}
    </div>
  );
}
