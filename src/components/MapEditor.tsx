import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../api';
import type { MapSummary } from '../types';
import { Modal, Spinner } from './ui';

const EMOJIS = ['🌆', '🗺️', '💛', '🥐', '🎭', '🌳', '🚀', '🎧', '🏛️', '🍜', '❤️', '✨', '🎨', '🏙️', '🎉', '☕'];

export function MapEditorModal({
  map,
  onClose,
  onSaved,
  onDeleted,
  notify,
}: {
  map: MapSummary | null;
  onClose: () => void;
  onSaved: (map: MapSummary, created: boolean) => void;
  onDeleted: () => void;
  notify: (message: string, kind?: 'success' | 'error' | 'info') => void;
}) {
  const editing = Boolean(map);
  const [title, setTitle] = useState(map?.title ?? '');
  const [description, setDescription] = useState(map?.description ?? '');
  const [emoji, setEmoji] = useState(map?.emoji ?? '🌆');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const submit = async () => {
    setError('');
    if (title.trim().length < 2) {
      setError('Название карты — минимум 2 символа');
      return;
    }
    setSaving(true);
    try {
      if (map) {
        const result = await api.updateMap(map.id, {
          title: title.trim(),
          description: description.trim(),
          emoji,
        });
        notify('Карта обновлена', 'success');
        onSaved(result.map, false);
      } else {
        const result = await api.createMap({
          title: title.trim(),
          description: description.trim(),
          emoji,
        });
        notify('Карта создана', 'success');
        onSaved(result.map, true);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось сохранить карту');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!map) return;
    setDeleting(true);
    setError('');
    try {
      await api.deleteMap(map.id);
      notify('Карта удалена', 'info');
      onDeleted();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось удалить карту');
      setDeleting(false);
    }
  };

  const footer = (
    <div className="modal-actions">
      <div className="modal-actions__left" />
      <div className="modal-actions__right">
        <button className="btn btn--ghost" onClick={onClose} disabled={saving}>
          Отмена
        </button>
        <button className="btn btn--primary" onClick={submit} disabled={saving}>
          {saving ? <Spinner /> : null}
          {editing ? 'Сохранить' : 'Создать карту'}
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      title={editing ? 'Настройки карты' : 'Новая карта'}
      subtitle={editing ? map?.title : 'Люди, места и события — в одном пространстве'}
      icon={<span className="modal__emoji">{emoji}</span>}
      onClose={onClose}
      footer={footer}
      size="md"
    >
      <div className="map-editor">
        <div className="field">
          <span className="field__label">Иконка</span>
          <div className="emoji-grid">
            {EMOJIS.map((item) => (
              <button
                key={item}
                type="button"
                className={`emoji-btn ${emoji === item ? 'is-active' : ''}`}
                onClick={() => setEmoji(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="field__label">Название</span>
          <span className="field__control">
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Например, Москва на выходные"
              maxLength={80}
            />
          </span>
        </label>

        <label className="field">
          <span className="field__label">
            Описание <em>· необязательно</em>
          </span>
          <span className="field__control field__control--textarea">
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Для чего эта карта и кто в ней участвует"
              rows={3}
              maxLength={600}
            />
          </span>
        </label>

        {error ? <div className="form-error">{error}</div> : null}

        {editing ? (
          <div className="danger-zone">
            <div>
              <strong>Удалить карту</strong>
              <p>Все места и события исчезнут для всех участников. Это необратимо.</p>
            </div>
            {confirmDelete ? (
              <div className="danger-zone__actions">
                <button className="btn btn--danger btn--sm" onClick={remove} disabled={deleting}>
                  {deleting ? <Spinner /> : <Trash2 size={14} />} Точно удалить
                </button>
                <button className="btn btn--ghost btn--sm" onClick={() => setConfirmDelete(false)}>
                  Отмена
                </button>
              </div>
            ) : (
              <button className="btn btn--danger-ghost btn--sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} /> Удалить
              </button>
            )}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
