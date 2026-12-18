import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { getDesk } from '../catalog';
import { useStore } from '../store';
import { MAX_FILE_BYTES, parseSetup, type NamedSetup, type Setup } from '../setup';

type Action = { type: 'save' } | { type: 'rename' | 'duplicate' | 'delete'; entry: NamedSetup };

export default function SetupLibrary({
  onLoad,
  saveRequest,
}: {
  saveRequest: number;
  onLoad: (setup: Setup) => void;
}) {
  const { named, storageAvailable, save, rename, remove } = useStore();
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  function start(next: Action) {
    setName(
      next.type === 'save'
        ? 'My MAGNUS setup'
        : next.type === 'duplicate'
          ? next.entry.name.slice(0, 55) + ' copy'
          : next.entry.name,
    );
    setAction(next);
    dialog.current?.showModal();
  }

  useEffect(() => {
    if (saveRequest) start({ type: 'save' });
  }, [saveRequest]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!action) return;
    try {
      if (action.type === 'save') save(name);
      if (action.type === 'rename') rename(action.entry.id, name);
      if (action.type === 'duplicate') save(name, action.entry.setup);
      if (action.type === 'delete') remove(action.entry.id);
      dialog.current?.close();
      setMessage(action.type === 'delete' ? 'Setup deleted.' : 'Setup saved.');
    } catch (error) {
      const input = dialog.current?.querySelector('input');
      if (!input) return;
      input.setCustomValidity(error instanceof Error ? error.message : 'Unable to save the setup.');
      input.reportValidity();
    }
  }

  async function importSetup(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!selected) return;
    try {
      if (selected.size > MAX_FILE_BYTES) throw new Error('This file is too large to be a setup.');
      let data: unknown;
      try {
        data = JSON.parse(await selected.text());
      } catch {
        throw new Error('Choose a valid JSON setup file.');
      }
      onLoad(parseSetup(data));
      setMessage('Setup imported into the workspace.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not import this setup.');
    }
  }

  return (
    <section className="library-content" aria-label="Setup library">
      <div className="section-line library-heading">
        <p className="secondary">
          {storageAvailable
            ? 'Stored in this browser'
            : 'Browser storage is unavailable. Copy a share link to keep your changes.'}
        </p>
        <button className="button button-primary" onClick={() => start({ type: 'save' })}>
          Save setup
        </button>
      </div>
      {!!named.length && (
        <ul className="saved-list">
          {named.map((entry) => (
            <li className="saved-entry" key={entry.id}>
              <div>
                <strong>{entry.name}</strong>
                <span className="secondary">
                  {getDesk(entry.setup.deskId).name} · {entry.setup.height} mm
                </span>
              </div>
              <div className="saved-actions">
                <button
                  className="button button-small"
                  onClick={() => {
                    onLoad(entry.setup);
                    setMessage('Setup loaded.');
                  }}
                  aria-label={'Load ' + entry.name}
                >
                  Load
                </button>
                <button
                  className="button button-small"
                  onClick={() => start({ type: 'rename', entry })}
                  aria-label={'Rename ' + entry.name}
                >
                  Rename
                </button>
                <button
                  className="button button-small"
                  onClick={() => start({ type: 'duplicate', entry })}
                  aria-label={'Duplicate ' + entry.name}
                >
                  Duplicate
                </button>
                <button
                  className="button button-small button-danger"
                  onClick={() => start({ type: 'delete', entry })}
                  aria-label={'Delete ' + entry.name}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="library-tools">
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={importSetup}
          aria-label="Setup JSON file"
        />
        <button className="button" onClick={() => file.current?.click()}>
          Import older setup
        </button>
      </div>
      <p className="feedback" role="status">
        {message}
      </p>
      <dialog
        className="dialog"
        ref={dialog}
        aria-labelledby="setup-dialog-title"
        onClose={() => setAction(null)}
      >
        {action && (
          <form onSubmit={submit}>
            <h2 id="setup-dialog-title">
              {
                {
                  save: 'Save setup',
                  rename: 'Rename setup',
                  duplicate: 'Duplicate setup',
                  delete: 'Delete setup',
                }[action.type]
              }
            </h2>
            {action.type === 'delete' ? (
              <p>Delete “{action.entry.name}” from this browser?</p>
            ) : (
              <label className="name-label">
                Setup name
                <input
                  autoFocus
                  value={name}
                  maxLength={60}
                  required
                  onChange={(event) => {
                    event.target.setCustomValidity('');
                    setName(event.target.value);
                  }}
                />
              </label>
            )}
            <div className="dialog-buttons">
              <button type="button" className="button" onClick={() => dialog.current?.close()}>
                Cancel
              </button>
              <button
                className={'button ' + (action.type === 'delete' ? 'button-danger' : 'button-primary')}
                type="submit"
              >
                {action.type === 'delete' ? 'Delete' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}
