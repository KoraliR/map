import { useEffect, useState } from 'react';
import { Check, Copy, Link2, LogOut, Mail, ShieldCheck, UserMinus, Users } from 'lucide-react';
import { api } from '../api';
import type { MapDetail, MapMember, Role, User } from '../types';
import { Avatar, Modal, Spinner } from './ui';

const ROLE_LABEL: Record<Role, string> = {
  owner: 'Владелец',
  editor: 'Редактор',
  viewer: 'Просмотр',
};

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function ShareModal({
  detail,
  currentUser,
  onClose,
  onChanged,
  onLeft,
  notify,
}: {
  detail: MapDetail;
  currentUser: User;
  onClose: () => void;
  onChanged: () => void;
  onLeft: () => void;
  notify: (message: string, kind?: 'success' | 'error' | 'info') => void;
}) {
  const map = detail.map;
  const isOwner = map.role === 'owner';
  const [members, setMembers] = useState<MapMember[]>(map.members);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('editor');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [busyMember, setBusyMember] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    setMembers(map.members);
  }, [map.members]);

  const code = map.shareCode ?? '';
  const link = `${window.location.origin}/?join=${code}`;

  const copy = async (value: string, key: 'code' | 'link') => {
    const ok = await copyText(value);
    if (!ok) {
      notify('Не удалось скопировать — выделите вручную', 'error');
      return;
    }
    setCopied(key);
    window.setTimeout(() => setCopied(null), 2200);
  };

  const invite = async () => {
    setInviteError('');
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
      setInviteError('Введите корректную почту');
      return;
    }
    setInviting(true);
    try {
      const result = await api.addMember(map.id, clean, role);
      setMembers((previous) => [...previous, result.member]);
      setEmail('');
      notify(`${result.member.name} добавлен(а) в карту`, 'success');
      onChanged();
    } catch (caught) {
      setInviteError(caught instanceof Error ? caught.message : 'Не удалось пригласить');
    } finally {
      setInviting(false);
    }
  };

  const changeRole = async (member: MapMember, nextRole: Role) => {
    setBusyMember(member.id);
    try {
      await api.setMemberRole(map.id, member.id, nextRole);
      setMembers((previous) =>
        previous.map((item) => (item.id === member.id ? { ...item, role: nextRole } : item)),
      );
      notify(`Роль обновлена: ${ROLE_LABEL[nextRole].toLowerCase()}`, 'success');
      onChanged();
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : 'Не удалось изменить роль', 'error');
    } finally {
      setBusyMember(null);
    }
  };

  const removeMember = async (member: MapMember) => {
    setBusyMember(member.id);
    try {
      await api.removeMember(map.id, member.id);
      setMembers((previous) => previous.filter((item) => item.id !== member.id));
      notify('Участник удалён из карты', 'info');
      onChanged();
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : 'Не удалось удалить участника', 'error');
    } finally {
      setBusyMember(null);
    }
  };

  const leave = async () => {
    setLeaving(true);
    try {
      await api.leaveMap(map.id);
      notify('Вы покинули карту', 'info');
      onLeft();
      onClose();
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : 'Не удалось покинуть карту', 'error');
      setLeaving(false);
    }
  };

  return (
    <Modal
      title="Общая карта"
      subtitle={map.title}
      icon={<Users size={18} />}
      onClose={onClose}
      size="md"
      footer={
        <div className="modal-actions">
          <div className="modal-actions__left">
            {!isOwner ? (
              confirmLeave ? (
                <span className="inline-confirm">
                  Покинуть карту?
                  <button className="btn btn--danger btn--sm" onClick={leave} disabled={leaving}>
                    {leaving ? <Spinner /> : null} Покинуть
                  </button>
                  <button className="btn btn--ghost btn--sm" onClick={() => setConfirmLeave(false)}>
                    Отмена
                  </button>
                </span>
              ) : (
                <button className="btn btn--danger-ghost btn--sm" onClick={() => setConfirmLeave(true)}>
                  <LogOut size={14} /> Покинуть карту
                </button>
              )
            ) : null}
          </div>
          <button className="btn btn--primary" onClick={onClose}>
            Готово
          </button>
        </div>
      }
    >
      <div className="share">
        <div className="share-code">
          <div>
            <span className="share-code__label">Код приглашения</span>
            <strong className="share-code__value">{code}</strong>
          </div>
          <button className="btn btn--ghost btn--sm" onClick={() => copy(code, 'code')}>
            {copied === 'code' ? <Check size={15} /> : <Copy size={15} />}
            {copied === 'code' ? 'Скопировано' : 'Копировать'}
          </button>
        </div>

        <div className="share-link">
          <Link2 size={15} />
          <input readOnly value={link} aria-label="Ссылка-приглашение" />
          <button className="btn btn--primary btn--sm" onClick={() => copy(link, 'link')}>
            {copied === 'link' ? <Check size={15} /> : <Copy size={15} />}
            {copied === 'link' ? 'Готово' : 'Ссылка'}
          </button>
        </div>

        <p className="share__hint">
          Отправьте ссылку или код другу. Присоединившиеся получают права редактора: могут
          добавлять места и события. Управлять участниками может владелец.
        </p>

        <div className="members">
          <div className="members__head">
            <span>
              <Users size={14} /> Участники <b>{members.length}</b>
            </span>
            {isOwner ? <span className="members__you">вы — владелец</span> : null}
          </div>
          {members.map((member) => (
            <div className="member-row" key={member.id}>
              <Avatar name={member.name} color={member.avatarColor} size={34} />
              <div className="member-row__info">
                <strong>
                  {member.name}
                  {member.id === currentUser.id ? ' (вы)' : ''}
                </strong>
                <span>{member.email}</span>
              </div>
              {isOwner && member.role !== 'owner' ? (
                <>
                  <select
                    className="member-row__role"
                    value={member.role}
                    disabled={busyMember === member.id}
                    onChange={(event) => changeRole(member, event.target.value as Role)}
                    aria-label={`Роль ${member.name}`}
                  >
                    <option value="editor">Редактор</option>
                    <option value="viewer">Просмотр</option>
                  </select>
                  <button
                    className="icon-btn icon-btn--danger"
                    title="Удалить участника"
                    onClick={() => removeMember(member)}
                    disabled={busyMember === member.id}
                  >
                    <UserMinus size={15} />
                  </button>
                </>
              ) : (
                <span className={`role-badge role-badge--${member.role}`}>
                  {member.role === 'owner' ? <ShieldCheck size={12} /> : null}
                  {ROLE_LABEL[member.role]}
                </span>
              )}
            </div>
          ))}
        </div>

        {isOwner ? (
          <div className="invite">
            <div className="invite__label">
              <Mail size={14} /> Пригласить по почте
            </div>
            <div className="invite__form">
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="friend@moscow.app"
                aria-label="Почта друга"
              />
              <select value={role} onChange={(event) => setRole(event.target.value as Role)} aria-label="Роль">
                <option value="editor">Редактор</option>
                <option value="viewer">Просмотр</option>
              </select>
              <button className="btn btn--primary btn--sm" onClick={invite} disabled={inviting}>
                {inviting ? <Spinner /> : null} Пригласить
              </button>
            </div>
            {inviteError ? <div className="form-error">{inviteError}</div> : null}
            <p className="invite__hint">
              Пользователь должен быть зарегистрирован. Если его нет — отправьте ссылку выше.
            </p>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

export function JoinModal({
  initialCode,
  onClose,
  onJoined,
  notify,
}: {
  initialCode?: string;
  onClose: () => void;
  onJoined: (mapId: string) => void;
  notify: (message: string, kind?: 'success' | 'error' | 'info') => void;
}) {
  const [code, setCode] = useState((initialCode ?? '').toUpperCase());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (code.trim().length < 4) {
      setError('Код слишком короткий');
      return;
    }
    setBusy(true);
    try {
      const result = await api.joinMap(code.trim());
      notify(
        result.alreadyMember
          ? 'Вы уже участник этой карты'
          : `Вы присоединились к «${result.map.title}»`,
        'success',
      );
      onJoined(result.map.id);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось присоединиться');
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Войти по коду"
      subtitle="Код приглашения выдаёт владелец общей карты"
      icon={<Users size={18} />}
      onClose={onClose}
      size="sm"
    >
      <div className="join">
        <label className="field">
          <span className="field__label">Код карты</span>
          <span className="field__control">
            <input
              className="code-input"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16))
              }
              placeholder="MOSCOW26"
              maxLength={16}
              onKeyDown={(event) => {
                if (event.key === 'Enter') submit();
              }}
            />
          </span>
        </label>

        {error ? <div className="form-error">{error}</div> : null}

        <button className="btn btn--primary btn--wide" onClick={submit} disabled={busy}>
          {busy ? <Spinner /> : null} Присоединиться к карте
        </button>

        <p className="join__hint">
          Попросите код у владельца или откройте ссылку-приглашение. Для демо попробуйте код{' '}
          <code>MOSCOW26</code> — карта «Москва на выходные».
        </p>
      </div>
    </Modal>
  );
}
