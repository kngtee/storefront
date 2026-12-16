import { and, asc, eq, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { members, roles } from "@/db/schema";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { PageHead } from "@/components/PageHead";
import { PendingButton } from "@/components/PendingButton";
import { PERMISSIONS } from "@/lib/permissions";
import { APP_URL } from "@/lib/urls";
import { addRole, changeWorkerRole, inviteWorker, removeWorker, saveRolePermissions } from "@/server/actions/workers";
import { getMembership } from "@/server/membership";
import { when } from "@/lib/words";

export const metadata = { title: "Workers" };

export default async function WorkersPage({ params }: { params: Promise<{ shop: string }> }) {
  const { shop: slug } = await params;
  const m = await getMembership(slug);
  if (!m.can("workers.manage")) notFound();
  const roleList = await db.select().from(roles).where(eq(roles.shopId, m.shop.id)).orderBy(asc(roles.createdAt));
  const team = await db
    .select({ mem: members, role: roles })
    .from(members)
    .innerJoin(roles, eq(roles.id, members.roleId))
    .where(and(eq(members.shopId, m.shop.id), ne(members.status, "removed")))
    .orderBy(asc(members.createdAt));
  const editable = roleList.filter((r) => !r.isOwner);
  const assignable = roleList.filter((r) => m.role.isOwner || !r.isOwner);
  const hidden = (id: string) => (
    <>
      <input type="hidden" name="$shop" value={slug} />
      <input type="hidden" name="$id" value={id} />
    </>
  );

  return (
    <>
      <PageHead title="Workers" />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 48, alignItems: "flex-start" }}>
        <div style={{ flex: "999 1 560px", minWidth: 0, display: "grid", gap: 48 }}>
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 640 }}>
              <thead><tr><th scope="col" style={{ width: "28%" }}>Name</th><th scope="col" style={{ width: "34%" }}>Role</th><th scope="col" style={{ width: "22%" }}>Status</th><th scope="col" style={{ width: "16%" }}><span className="visually-hidden">Action</span></th></tr></thead>
              <tbody>
                {team.map(({ mem, role }) => {
                  const self = mem.id === m.member.id;
                  const locked = self || (role.isOwner && !m.role.isOwner);
                  return (
                    <tr key={mem.id}>
                      <th scope="row" style={{ fontWeight: self ? 600 : 400 }}>{mem.displayName}{mem.phone ? <p className="muted" style={{ fontSize: 13 }}>{mem.phone}</p> : null}</th>
                      <td>
                        {locked ? role.name : (
                          <form action={changeWorkerRole} style={{ display: "flex", gap: 8 }}>
                            {hidden(mem.id)}
                            <label className="visually-hidden" htmlFor={`role-${mem.id}`}>Role for {mem.displayName}</label>
                            <select id={`role-${mem.id}`} name="roleId" defaultValue={role.id}>
                              {assignable.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                            </select>
                            <PendingButton pending="Saving…" variant="quiet" small>Change</PendingButton>
                          </form>
                        )}
                      </td>
                      <td>
                        {mem.status === "invited" ? (
                          <div>
                            <span className="status status-wait">Invited</span>
                            {mem.inviteToken ? <p style={{ fontSize: 13, wordBreak: "break-all" }} className="muted">{APP_URL}/invite/{mem.inviteToken}</p> : null}
                          </div>
                        ) : self ? "You" : mem.lastSeenAt ? when(mem.lastSeenAt) : <span className="status status-good">Active</span>}
                      </td>
                      <td className="right">
                        {!self && !role.isOwner ? (
                          <form action={removeWorker}>{hidden(mem.id)}<PendingButton pending="Removing…" variant="danger" small>Remove</PendingButton></form>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <section aria-labelledby="perm-h" style={{ display: "grid", gap: 12 }}>
            <h2 id="perm-h" style={{ fontSize: "var(--step-2)" }}>What each role can do</h2>
            <p className="muted measure">The owner can do everything. Tick a box to let a role do it too.</p>
            <ActionForm action={saveRolePermissions} className="form" id="perm-form">
              <input type="hidden" name="$shop" value={slug} />
              <div className="table-wrap" style={{ maxWidth: "100%" }}>
                <table className="table" style={{ minWidth: 160 + editable.length * 120 }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: `${Math.max(28, 100 - editable.length * 14)}%` }}>Permission</th>
                      {editable.map((r) => (
                        <th scope="col" className="center" key={r.id} style={{ width: `${Math.min(72, editable.length * 14) / editable.length}%` }}>{r.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {PERMISSIONS.map((p) => (
                      <tr key={p.key}>
                        <th scope="row">{p.label}</th>
                        {editable.map((r) => (
                          <td className="center" key={r.id}>
                            <input type="checkbox" name={`perm:${r.id}`} value={p.key} defaultChecked={r.permissions.includes(p.key)} aria-label={`${r.name}: ${p.label}`} style={{ margin: 11 }} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div><SubmitButton pending="Saving…">Save permissions</SubmitButton></div>
            </ActionForm>
          </section>
        </div>

        <div style={{ flex: "1 1 300px", display: "grid", gap: 40 }}>
          <section aria-labelledby="inv-h" style={{ display: "grid", gap: 16 }}>
            <h2 id="inv-h" style={{ fontSize: "var(--step-2)" }}>Invite a worker</h2>
            <ActionForm action={inviteWorker}>
              <input type="hidden" name="$shop" value={slug} />
              <Field name="name" label="Their name" required autoComplete="off" />
              <Field name="roleId" label="Role" as="select" required options={assignable.filter((r) => !r.isOwner).map((r) => ({ value: r.id, label: r.name }))} />
              <Field name="phone" label="Phone" type="tel" inputMode="tel" autoComplete="off" />
              <Field name="email" label="Email" type="email" inputMode="email" autoComplete="off" />
              <SubmitButton pending="Making the invite…">Make invite link</SubmitButton>
            </ActionForm>
            <p className="hint">You’ll get a link to send them on WhatsApp. They open it, create an account and join your shop.</p>
          </section>
          <section aria-labelledby="role-h" style={{ display: "grid", gap: 16 }}>
            <h2 id="role-h" style={{ fontSize: "var(--step-2)" }}>Add a role</h2>
            <ActionForm action={addRole}>
              <input type="hidden" name="$shop" value={slug} />
              <Field name="name" label="Role name" required placeholder="Weekend cashier" />
              <SubmitButton pending="Adding…" variant="secondary">Add role</SubmitButton>
            </ActionForm>
          </section>
        </div>
      </div>
    </>
  );
}
