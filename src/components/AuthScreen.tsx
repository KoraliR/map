import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Layers,
  Lock,
  Mail,
  MapPin,
  Play,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react';
import { api } from '../api';
import { MAP_THEMES } from '../lib/theme';
import type { MapTheme, User } from '../types';
import { CityBackdrop } from './CityBackdrop';
import { Spinner } from './ui';

type Mode = 'login' | 'register';

export function AuthScreen({
  theme,
  onTheme,
  onAuthenticated,
}: {
  theme: MapTheme;
  onTheme: (theme: MapTheme) => void;
  onAuthenticated: (user: User) => void;
}) {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState<'form' | 'demo' | null>(null);
  const [demoMode, setDemoMode] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api
      .config()
      .then((config) => {
        if (!cancelled) setDemoMode(config.demoMode);
      })
      .catch(() => {
        // старый сервер без /api/config — оставляем демо-кнопку
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setConfirm('');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Введите корректную почту');
      return;
    }
    if (password.length < 8) {
      setError('Пароль должен быть не короче 8 символов');
      return;
    }
    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Как вас зовут? Минимум 2 символа');
        return;
      }
      if (password !== confirm) {
        setError('Пароли не совпадают');
        return;
      }
    }
    setPending('form');
    try {
      const result =
        mode === 'login'
          ? await api.login(email.trim(), password)
          : await api.register(name.trim(), email.trim(), password);
      onAuthenticated(result.user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не получилось. Попробуйте ещё раз');
    } finally {
      setPending(null);
    }
  };

  const loginDemo = async () => {
    setError('');
    setPending('demo');
    try {
      const result = await api.login('demo@moscow.app', 'demo1234');
      onAuthenticated(result.user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Демо-доступ недоступен');
      setPending(null);
    }
  };

  return (
    <div className="auth">
      <CityBackdrop />
      <div className="auth__inner">
        <section className="auth-hero">
          <div className="brand brand--auth">
            <span className="brand__mark">
              <MapPin size={18} strokeWidth={2.4} />
            </span>
            <span className="brand__word">
              МОСКВА <em>//</em> MAP
            </span>
          </div>

          <div className="auth-hero__body">
            <div className="eyebrow">
              <Sparkles size={13} /> личная карта города
            </div>
            <h1>
              Твоя Москва.
              <br />
              <span className="accent-text">Твои миссии.</span>
            </h1>
            <p className="auth-hero__lead">
              Отмечай места, которые уже покорил, и планируй следующие. Веди карту один или вместе с
              друзьями — в одном из трёх стилей.
            </p>

            <ul className="auth-features">
              <li>
                <span className="auth-features__icon">
                  <CheckCircle2 size={17} />
                </span>
                <div>
                  <strong>Посещено и запланировано</strong>
                  <span>Карта и список миссий — с описаниями, датами и оценками</span>
                </div>
              </li>
              <li>
                <span className="auth-features__icon">
                  <Users size={17} />
                </span>
                <div>
                  <strong>Общие карты</strong>
                  <span>Приглашайте друзей по ссылке или коду и отмечайте вместе</span>
                </div>
              </li>
              <li>
                <span className="auth-features__icon">
                  <Layers size={17} />
                </span>
                <div>
                  <strong>Три стиля карты</strong>
                  <span>Схема, Cyberpunk 2077 и GTA 6 — переключаются в один клик</span>
                </div>
              </li>
            </ul>
          </div>

          <div className="auth-themes">
            <span className="auth-themes__label">Стиль карты</span>
            <div className="auth-themes__row">
              {MAP_THEMES.map((item) => {
                const Icon = item.Icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`theme-preview ${theme === item.key ? 'is-active' : ''}`}
                    onClick={() => onTheme(item.key)}
                    title={item.hint}
                  >
                    <span
                      className="theme-preview__swatch"
                      style={{
                        background: `linear-gradient(135deg, ${item.swatches[0]} 0%, ${item.swatches[1]} 52%, ${item.swatches[2]} 100%)`,
                      }}
                    />
                    <span className="theme-preview__meta">
                      <Icon size={13} />
                      {item.full}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="auth-themes__hint">Стиль можно сменить в любой момент — данные останутся на месте.</p>
          </div>
        </section>

        <section className="auth-panel">
          <div className="auth-card">
            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={mode === 'login' ? 'is-active' : ''}
                onClick={() => switchMode('login')}
              >
                Вход
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={mode === 'register' ? 'is-active' : ''}
                onClick={() => switchMode('register')}
              >
                Регистрация
              </button>
            </div>

            <div className="auth-card__head">
              <h2>{mode === 'login' ? 'С возвращением' : 'Создать аккаунт'}</h2>
              <p>
                {mode === 'login'
                  ? 'Войдите, чтобы открыть свои карты и планы.'
                  : 'Пара полей — и ваша карта Москвы готова.'}
              </p>
            </div>

            <form onSubmit={submit} className="auth-form" noValidate>
              {mode === 'register' ? (
                <label className="field">
                  <span className="field__label">Как вас зовут</span>
                  <span className="field__control">
                    <UserRound size={16} />
                    <input
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Например, Демид"
                      autoComplete="name"
                      maxLength={60}
                    />
                  </span>
                </label>
              ) : null}

              <label className="field">
                <span className="field__label">Почта</span>
                <span className="field__control">
                  <Mail size={16} />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@moscow.app"
                    autoComplete="email"
                    maxLength={254}
                  />
                </span>
              </label>

              <label className="field">
                <span className="field__label">Пароль</span>
                <span className="field__control">
                  <Lock size={16} />
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={mode === 'register' ? 'Минимум 8 символов' : 'Ваш пароль'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    maxLength={200}
                  />
                </span>
              </label>

              {mode === 'register' ? (
                <label className="field">
                  <span className="field__label">Повторите пароль</span>
                  <span className="field__control">
                    <Lock size={16} />
                    <input
                      type="password"
                      value={confirm}
                      onChange={(event) => setConfirm(event.target.value)}
                      placeholder="Ещё раз"
                      autoComplete="new-password"
                      maxLength={200}
                    />
                  </span>
                </label>
              ) : null}

              {error ? (
                <div className="form-error" role="alert">
                  {error}
                </div>
              ) : null}

              <button type="submit" className="btn btn--primary btn--wide" disabled={pending !== null}>
                {pending === 'form' ? <Spinner /> : null}
                {mode === 'login' ? 'Войти' : 'Создать аккаунт'}
                {pending === null ? <ArrowRight size={17} /> : null}
              </button>
            </form>

            {demoMode ? (
              <>
                <div className="auth-divider">
                  <span>или</span>
                </div>

                <button
                  type="button"
                  className="btn btn--ghost btn--wide"
                  onClick={loginDemo}
                  disabled={pending !== null}
                >
                  {pending === 'demo' ? <Spinner /> : <Play size={16} />}
                  Войти в демо-аккаунт
                </button>

                <p className="auth-card__note">
                  Демо: <code>demo@moscow.app</code> · <code>demo1234</code>
                </p>
              </>
            ) : null}
          </div>

          <p className="auth-footnote">
            <MapPin size={13} /> Москва, 55.7558° N · 37.6173° E
          </p>
        </section>
      </div>
    </div>
  );
}
