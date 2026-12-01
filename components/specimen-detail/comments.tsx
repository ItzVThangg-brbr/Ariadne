"use client";

import { useState } from "react";
import { EyeOff, Eye, Flag, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ReasonDialog } from "@/components/reason-dialog";
import {
  addCommentAction,
  deleteCommentAction,
  editCommentAction,
  setCommentHiddenAction,
} from "@/lib/actions/engagement";
import type { Comment } from "@/lib/data/types";
import { REPORT_REASONS } from "@/lib/taxonomy";
import { formatDateTime } from "./format";
import { submitReport } from "./report";

const MAX_LENGTH = 1000;

interface CommentsProps {
  specimenId: string;
  initial: Comment[];
  viewerId: string;
  isExpert: boolean;
}

export function Comments({ specimenId, initial, viewerId, isExpert }: CommentsProps) {
  const [comments, setComments] = useState(initial);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const replace = (next: Comment) => setComments((list) => list.map((c) => (c.id === next.id ? next : c)));

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const res = await addCommentAction(specimenId, body);
      if (res.ok) {
        setComments((list) => [...list, res.data]);
        setText("");
      } else {
        toast.error(res.error);
      }
    } catch {
      toast.error("Không kết nối được máy chủ, vui lòng thử lại.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="comments-title" className="glass-strong space-y-4 rounded-2xl p-4 sm:p-5">
      <h2 id="comments-title" className="text-lg font-semibold">
        Bình luận ({comments.length})
      </h2>

      {comments.length === 0 ? (
        <p className="rounded-xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">
          Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nhận của bạn.
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              isMine={c.authorId === viewerId}
              isExpert={isExpert}
              onChange={replace}
              onRemove={() => setComments((list) => list.filter((x) => x.id !== c.id))}
            />
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="space-y-2 border-t pt-4">
        <label htmlFor="new-comment" className="text-sm font-medium">
          Viết bình luận
        </label>
        <Textarea
          id="new-comment"
          value={text}
          maxLength={MAX_LENGTH}
          disabled={sending}
          placeholder="Chia sẻ nhận xét hoặc câu hỏi của bạn về hiện vật này"
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
            {text.length}/{MAX_LENGTH}
          </span>
          <Button type="submit" disabled={sending || text.trim().length === 0} aria-busy={sending}>
            {sending && <Loader2 className="animate-spin" aria-hidden />}
            {sending ? "Đang gửi..." : "Gửi bình luận"}
          </Button>
        </div>
      </form>
    </section>
  );
}

interface CommentItemProps {
  comment: Comment;
  isMine: boolean;
  isExpert: boolean;
  onChange: (c: Comment) => void;
  onRemove: () => void;
}

function CommentItem({ comment, isMine, isExpert, onChange, onRemove }: CommentItemProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || saving) return;
    setSaving(true);
    try {
      const res = await editCommentAction(comment.id, body);
      if (res.ok) {
        onChange(res.data);
        setEditing(false);
      } else {
        toast.error(res.error);
      }
    } catch {
      toast.error("Không kết nối được máy chủ, vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const res = await deleteCommentAction(comment.id);
    if (!res.ok) {
      toast.error(res.error);
      throw new Error(res.error); // giữ hộp xác nhận mở để thử lại
    }
    toast.success("Đã xóa bình luận.");
    onRemove();
  }

  async function handleToggleHidden() {
    if (toggling) return;
    setToggling(true);
    try {
      const next = !comment.hidden;
      const res = await setCommentHiddenAction(comment.id, next);
      if (res.ok) {
        onChange({ ...comment, hidden: next });
        toast.success(next ? "Đã ẩn bình luận." : "Đã hiện lại bình luận.");
      } else {
        toast.error(res.error);
      }
    } catch {
      toast.error("Không kết nối được máy chủ, vui lòng thử lại.");
    } finally {
      setToggling(false);
    }
  }

  // Người không phải nhà khảo cổ chỉ thấy thông điệp thay thế (do server đổi) khi bình luận bị ẩn.
  const maskedForMe = comment.hidden && !isExpert;
  const time = formatDateTime(comment.createdAt);

  return (
    <li className="rounded-xl bg-white/50 p-3 ring-1 ring-white/70">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-sm font-semibold">{comment.authorName}</span>
        {isMine && <Badge variant="secondary">Bạn</Badge>}
        {comment.hidden && isExpert && (
          <Badge variant="outline" className="border-warning text-warning">
            Đã ẩn
          </Badge>
        )}
        {time && (
          <time dateTime={comment.createdAt} className="text-xs text-muted-foreground">
            {time}
          </time>
        )}
        {comment.editedAt && <span className="text-xs text-muted-foreground">(đã sửa)</span>}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="mt-2 space-y-2">
          <Textarea
            aria-label="Sửa bình luận"
            value={draft}
            maxLength={MAX_LENGTH}
            disabled={saving}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setEditing(false);
                setDraft(comment.body);
              }}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={saving || draft.trim().length === 0} aria-busy={saving}>
              {saving && <Loader2 className="animate-spin" aria-hidden />}
              Lưu
            </Button>
          </div>
        </form>
      ) : (
        <p className={maskedForMe ? "mt-1 text-sm break-words text-muted-foreground italic" : "mt-1 text-sm break-words whitespace-pre-wrap"}>
          {comment.body}
        </p>
      )}

      {!editing && (
        <div className="mt-2 flex flex-wrap gap-1">
          {isMine && !comment.hidden && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)}>
              <Pencil aria-hidden /> Sửa
            </Button>
          )}
          {(isMine || isExpert) && (
            <ConfirmDialog
              trigger={
                <Button type="button" variant="ghost" size="sm">
                  <Trash2 aria-hidden /> Xóa
                </Button>
              }
              title="Xóa bình luận này?"
              description="Bình luận sẽ bị xóa vĩnh viễn và không khôi phục được."
              confirmLabel="Xóa bình luận"
              destructive
              onConfirm={handleDelete}
            />
          )}
          {isExpert && (
            <Button type="button" variant="ghost" size="sm" disabled={toggling} onClick={handleToggleHidden}>
              {comment.hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
              {comment.hidden ? "Hiện lại" : "Ẩn"}
            </Button>
          )}
          {!isMine && !maskedForMe && (
            <ReasonDialog
              trigger={
                <Button type="button" variant="ghost" size="sm" aria-label={`Báo cáo bình luận của ${comment.authorName}`}>
                  <Flag aria-hidden /> Báo cáo
                </Button>
              }
              title="Báo cáo bình luận"
              description="Bình luận vi phạm sẽ được nhà khảo cổ xem xét và có thể bị ẩn."
              reasons={REPORT_REASONS}
              submitLabel="Gửi báo cáo"
              onSubmit={(v) => submitReport({ targetType: "comment", targetId: comment.id, ...v })}
            />
          )}
        </div>
      )}
    </li>
  );
}
