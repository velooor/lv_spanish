/** Who may change the materials (R19): the owner always; others added and removed by email. */
import { useState } from 'react';
import { useApi } from '../api.ts';
import { useAsync } from '../useAsync.ts';
import { useAction } from './useAction.ts';

export const AdminsPanel = () => {
  const api = useApi();
  const { busy, run } = useAction();
  const { data, error, setData } = useAsync(() => api.admins(), []);
  const [email, setEmail] = useState('');
  return (
    <section className="panel" aria-labelledby="admins-h">
      <h2 id="admins-h">Администраторы</h2>
      <p className="muted">
        Только они видят «Материалы» и меняют темы и слова. Остальные учатся по тем же темам.
      </p>
      {error && <p className="error">Не удалось загрузить список: {error}</p>}
      {data && (
        <ul className="list">
          {data.owner && (
            <li>
              <span className="grow">{data.owner}</span>
              <span className="muted meta">владелец</span>
            </li>
          )}
          {data.emails.map((e) => (
            <li key={e}>
              <span className="grow">{e}</span>
              <button
                type="button"
                className="btn ghost small danger"
                aria-label={`Убрать администратора ${e}`}
                disabled={busy}
                onClick={() => {
                  void run(async () => {
                    setData(await api.removeAdmin(e));
                  }, 'Администратор убран');
                }}
              >
                Убрать
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="row"
        style={{ marginTop: '0.75rem' }}
        onSubmit={(ev) => {
          ev.preventDefault();
          void run(async () => {
            setData(await api.addAdmin(email.trim()));
            setEmail('');
          }, 'Администратор добавлен');
        }}
      >
        <label className="field grow" style={{ margin: 0 }}>
          <span className="sr-only">Email нового администратора</span>
          <input
            type="email"
            placeholder="Email Google-аккаунта"
            value={email}
            onChange={(ev) => {
              setEmail(ev.target.value);
            }}
          />
        </label>
        <button className="btn" disabled={busy || email.trim() === ''}>
          Добавить
        </button>
      </form>
    </section>
  );
};
