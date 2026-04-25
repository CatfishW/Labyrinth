import { useEffect, useState } from "react";
import { Check, Mail, Plus, Send, Trash2, UserCheck, UserMinus, UserPlus, Users } from "lucide-react";
import { api } from "../lib/api";
import type { FriendshipItem, FriendsList, Message, MessageBox } from "../lib/types";
import { useT } from "../lib/i18n";

type Tab = "friends" | "messages";

export function SocialPage() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("friends");
  const [box, setBox] = useState<MessageBox | null>(null);
  const [friends, setFriends] = useState<FriendsList | null>(null);
  const [selectedFriend, setSelectedFriend] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadMessages = async () => {
    const data = await api.messages();
    setBox(data);
  };

  const loadFriends = async () => {
    const data = await api.friends();
    setFriends(data);
  };

  useEffect(() => {
    void loadFriends();
    void loadMessages();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const sendToFriend = async () => {
    if (selectedFriend == null || !body.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await api.sendMessage(body, { friend_id: selectedFriend });
      setBody("");
      showToast(t("social.send"));
      await loadMessages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Message failed");
    } finally {
      setLoading(false);
    }
  };

  const addFriend = async () => {
    if (!addEmail.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await api.addFriend(addEmail.trim());
      setAddEmail("");
      showToast(t("social.friends.added"));
      await loadFriends();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  const acceptFriend = async (id: number) => {
    await api.acceptFriend(id);
    showToast(t("social.friends.accepted"));
    await loadFriends();
  };

  const rejectFriend = async (id: number) => {
    await api.rejectFriend(id);
    await loadFriends();
  };

  const removeFriend = async (id: number) => {
    await api.removeFriend(id);
    await loadFriends();
  };

  const markRead = async (id: number) => {
    await api.markMessageRead(id);
    await loadMessages();
  };

  const deleteMessage = async (id: number) => {
    if (!confirm(t("social.confirmDeleteMessage"))) return;
    await api.deleteMessage(id);
    await loadMessages();
  };

  const confirmed = friends?.confirmed ?? [];

  return (
    <div className="space-y-8">
      <header className="max-w-4xl space-y-2">
        <p className="text-base leading-relaxed text-sepia/80 sm:font-hand sm:text-xl">{t("social.lead")}</p>
        <h1 className="font-marker text-4xl leading-none sm:text-5xl">{t("social.title")}</h1>
      </header>

      {toast && (
        <div className="brutal-card border-accent bg-accent/10 p-3 text-center font-marker text-lg text-accentDeep">
          {toast}
        </div>
      )}
      {error && <p className="text-sm text-accentDeep">{error}</p>}

      <div className="flex gap-2">
        <button
          className={`btn-brutal text-sm ${tab === "friends" ? "bg-ink text-paper" : ""}`}
          onClick={() => setTab("friends")}
        >
          <Users size={14} /> {t("social.friends")}
        </button>
        <button
          className={`btn-brutal text-sm ${tab === "messages" ? "bg-ink text-paper" : ""}`}
          onClick={() => setTab("messages")}
        >
          <Mail size={14} /> {t("social.title")}
        </button>
      </div>

      {tab === "friends" && (
        <div className="space-y-6">
          <section className="brutal-card p-4">
            <h2 className="font-marker text-2xl">{t("social.friends.add")}</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
              <input
                className="ink-field flex-1"
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
                placeholder={t("social.friends.add.placeholder")}
                onKeyDown={(e) => e.key === "Enter" && addFriend()}
              />
              <button className="btn-brutal-accent py-3 sm:py-2" onClick={addFriend} disabled={loading || !addEmail.trim()}>
                <UserPlus size={14} /> {t("social.friends.add")}
              </button>
            </div>
          </section>

          {friends?.incoming && friends.incoming.length > 0 && (
            <section className="brutal-card p-4">
              <h2 className="font-marker text-2xl">{t("social.friends.incoming")}</h2>
              <div className="mt-3 space-y-2">
                {friends.incoming.map((f) => (
                  <FriendRow key={f.id} f={f}>
                    <button className="btn-brutal-accent py-2 text-xs" onClick={() => acceptFriend(f.id)}>
                      <UserCheck size={12} /> {t("social.friends.accept")}
                    </button>
                    <button className="btn-brutal py-2 text-xs" onClick={() => rejectFriend(f.id)}>
                      <UserMinus size={12} /> {t("social.friends.reject")}
                    </button>
                  </FriendRow>
                ))}
              </div>
            </section>
          )}

          <section className="brutal-card p-4">
            <h2 className="font-marker text-2xl">{t("social.friends.confirmed")}</h2>
            {confirmed.length === 0 && (
              <p className="mt-3 font-hand text-xl text-sepia/80">{t("social.friends.empty")}</p>
            )}
            {confirmed.length > 0 && (
              <div className="mt-3 space-y-2">
                {confirmed.map((f) => (
                  <FriendRow key={f.id} f={f}>
                    <button className="btn-brutal py-2 text-xs" onClick={() => removeFriend(f.id)}>
                      <Trash2 size={12} /> {t("social.friends.remove")}
                    </button>
                  </FriendRow>
                ))}
              </div>
            )}
          </section>

          {friends?.outgoing && friends.outgoing.length > 0 && (
            <section className="brutal-card p-4">
              <h2 className="font-marker text-2xl">{t("social.friends.sent")}</h2>
              <div className="mt-3 space-y-2">
                {friends.outgoing.map((f) => (
                  <FriendRow key={f.id} f={f}>
                    <span className="chip text-xs">{t("social.friends.pending")}</span>
                  </FriendRow>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === "messages" && (
        <div className="space-y-6">
          <section className="brutal-card p-4">
            <h2 className="font-marker text-2xl">{t("social.compose")}</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-[220px_1fr_auto] md:items-end">
              <label className="block">
                <span className="label-sm">{t("social.recipient")}</span>
                <select
                  className="ink-field mt-1"
                  value={selectedFriend ?? ""}
                  onChange={(e) => setSelectedFriend(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">{t("social.recipient.placeholder")}</option>
                  {confirmed.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.display_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label-sm">{t("social.body")}</span>
                <textarea
                  className="ink-field mt-1"
                  rows={2}
                  value={body}
                  placeholder={t("social.body.placeholder")}
                  onChange={(e) => setBody(e.target.value)}
                />
              </label>
              <button
                className="btn-brutal-accent py-3 md:py-2"
                onClick={sendToFriend}
                disabled={loading || selectedFriend == null || !body.trim()}
              >
                <Send size={15} /> {t("social.send")}
              </button>
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <MessageList
              title={t("social.inbox")}
              empty={t("social.empty")}
              items={box?.inbox ?? null}
              mode="inbox"
              onRead={markRead}
              onDelete={deleteMessage}
            />
            <MessageList
              title={t("social.sent")}
              empty={t("social.empty")}
              items={box?.sent ?? null}
              mode="sent"
              onRead={markRead}
              onDelete={deleteMessage}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function FriendRow({ f, children }: { f: FriendshipItem; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 border-2 border-ink bg-paper/70 p-3 shadow-brutalXs sm:flex sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-2">
        <span className="grid h-8 w-8 shrink-0 place-items-center border-2 border-ink bg-paperDark text-xs font-bold uppercase">
          {f.display_name.charAt(0)}
        </span>
        <div className="min-w-0">
          <p className="font-semibold leading-tight">{f.display_name}</p>
          <p className="break-all text-[10px] text-sepia">{f.email}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:flex sm:items-center">{children}</div>
    </div>
  );
}

function MessageList({
  title,
  empty,
  items,
  mode,
  onRead,
  onDelete,
}: {
  title: string;
  empty: string;
  items: Message[] | null;
  mode: "inbox" | "sent";
  onRead: (id: number) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}) {
  const t = useT();
  return (
    <section className="brutal-card p-4">
      <h2 className="font-marker text-2xl">{title}</h2>
      {!items && <div className="mt-3 h-28 animate-pulse bg-paperDark" />}
      {items && items.length === 0 && <p className="mt-3 font-hand text-xl text-sepia/80">{empty}</p>}
      {items && items.length > 0 && (
        <div className="mt-3 space-y-3">
          {items.map((m) => (
            <article key={m.id} className="border-2 border-ink bg-paper/70 p-3 shadow-brutalXs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="chip">
                  <Mail size={11} />{" "}
                  {mode === "inbox"
                    ? t("social.from", { name: m.sender_display })
                    : t("social.to", { name: m.recipient_display })}
                </span>
                <span className="text-[10px] uppercase tracking-widest text-sepia">
                  {new Date(m.created_at).toLocaleString()}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap font-hand text-xl leading-tight text-ink">{m.body}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {mode === "inbox" && !m.read_at && (
                  <button className="btn-brutal text-xs" onClick={() => onRead(m.id)}>
                    <Check size={12} /> {t("social.read")}
                  </button>
                )}
                <button className="btn-brutal text-xs text-accentDeep" onClick={() => onDelete(m.id)}>
                  <Trash2 size={12} /> {t("common.delete")}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
