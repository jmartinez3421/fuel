import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { FrequentItem, ListColor, ShopList } from '../types';
import { FOOD_BY_ID } from '../data/foods';
import {
  LIST_COLORS,
  addManual,
  changeQty,
  clearCompleted,
  filterFrequent,
  groupItems,
  listToText,
  newList,
  parseKestaText,
  recordFrequent,
  removeItem,
  stats,
  toggleItem,
  updateList,
} from '../lib/lists';
import { buyAmount } from '../lib/shopping';
import { formatEuros, listPrice, shopItemPrice } from '../lib/cost';
import { setKeepAwake } from '../lib/keepAwake';
import { success, tap } from '../lib/haptics';
import { BottomSheet } from '../components/ui/BottomSheet';
import { SwipeRow } from '../components/ui/SwipeRow';
import { useToast } from '../components/ui/Toast';
import { IconBack, IconCheck, IconChevron, IconMinus, IconPlus } from '../components/ui/Icons';

interface Props {
  lists: ShopList[];
  frequent: FrequentItem[];
  onLists: (next: ShopList[]) => void;
  onFrequent: (next: FrequentItem[]) => void;
  openId: string | null;
  onOpen: (id: string | null) => void;
}

const colorVar = (c: ListColor) => `var(--list-${c})`;

/** Pestaña Compra: listas "reales" (portadas de Kesta) con el estilo de Fuel. */
export function ShopScreen({ lists, frequent, onLists, onFrequent, openId, onOpen }: Props) {
  const open = lists.find((l) => l.id === openId) ?? null;
  return (
    <div key={open ? open.id : 'lists'} className="screen-enter">
      {open ? (
        <ListDetail list={open} lists={lists} frequent={frequent} onLists={onLists} onFrequent={onFrequent} onBack={() => onOpen(null)} />
      ) : (
        <ListsOverview lists={lists} onLists={onLists} onFrequent={onFrequent} frequent={frequent} onOpen={onOpen} />
      )}
    </div>
  );
}

/* ---------------- Resumen de listas ---------------- */

function ListsOverview({
  lists,
  frequent,
  onLists,
  onFrequent,
  onOpen,
}: Pick<Props, 'lists' | 'frequent' | 'onLists' | 'onFrequent'> & { onOpen: (id: string) => void }) {
  const notify = useToast();
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  // nueva key en cada apertura = formulario vacío sin cortar la animación de cierre
  const [sheetKey, setSheetKey] = useState(0);
  const startCreate = () => {
    setSheetKey((k) => k + 1);
    setCreating(true);
  };
  const startImport = () => {
    setSheetKey((k) => k + 1);
    setImporting(true);
  };

  const remove = (l: ShopList) => {
    const before = lists;
    onLists(lists.filter((x) => x.id !== l.id));
    notify(`Lista «${l.title}» eliminada`, () => onLists(before));
  };

  return (
    <div className="screen shop">
      <header className="day-top shop-top">
        <div>
          <p className="eyebrow">Compra</p>
          <h1 className="title">Tus listas</h1>
        </div>
        <button className="btn ghost pressable" onClick={startImport}>
          Importar
        </button>
      </header>

      {lists.length === 0 ? (
        <div className="card empty">
          <p>Aún no tienes listas de la compra.</p>
          <p className="hint center">Crea una o pasa alimentos desde la lista de la dieta, en Semana.</p>
          <button className="btn secondary pressable" onClick={startCreate}>
            <IconPlus /> Crear la primera lista
          </button>
        </div>
      ) : (
        <div className="card list-card shop-lists">
          {lists.map((l, i) => {
            const s = stats(l);
            const money = listPrice(l.items);
            return (
              <SwipeRow key={l.id} actions={[{ label: 'Eliminar', tone: 'danger', onAction: () => remove(l) }]} onTap={() => onOpen(l.id)}>
                <div className="shoplist-row pressable-soft" style={{ animationDelay: `${i * 40}ms` }}>
                  <span className="list-dot" style={{ background: colorVar(l.color) }} />
                  <div className="shoplist-info">
                    <span className="week-title">{l.title}</span>
                    <span className="meal-sub">
                      {s.total === 0 ? (
                        'Vacía'
                      ) : s.pending === 0 ? (
                        'Todo comprado'
                      ) : (
                        <>
                          <span className="num">{s.pending}</span> pendiente{s.pending === 1 ? '' : 's'}
                        </>
                      )}
                      {money.priced > 0 && money.pending > 0 && <span className="num"> · ≈ {formatEuros(money.pending)}</span>}
                    </span>
                    {s.total > 0 && (
                      <div className="progress shoplist-progress">
                        <div style={{ width: `${s.pct}%`, background: colorVar(l.color) }} />
                      </div>
                    )}
                  </div>
                  <IconChevron />
                </div>
              </SwipeRow>
            );
          })}
        </div>
      )}

      {lists.length > 0 && <p className="hint center">Desliza una lista a la izquierda para eliminarla.</p>}

      <div className="thumb-zone">
        <button className="btn primary wide pressable" onClick={startCreate}>
          <IconPlus /> Nueva lista
        </button>
      </div>

      <NewListSheet
        key={`new-${sheetKey}`}
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={(title, color) => {
          const l = newList(title, color);
          onLists([l, ...lists]);
          setCreating(false);
          onOpen(l.id);
        }}
      />
      <ImportSheet
        key={`imp-${sheetKey}`}
        open={importing}
        onClose={() => setImporting(false)}
        onImport={(text) => {
          const parsed = parseKestaText(text);
          let freq = frequent;
          const created = parsed.map((p, i) => {
            let l = newList(p.title, LIST_COLORS[(lists.length + i) % LIST_COLORS.length]);
            for (const it of p.items) {
              l = addManual(l, it.name, it.quantity);
              freq = recordFrequent(freq, it.name);
            }
            return l;
          });
          if (!created.length) return notify('No he encontrado artículos en el texto');
          onLists([...created, ...lists]);
          onFrequent(freq);
          setImporting(false);
          success();
          notify(created.length === 1 ? `Lista «${created[0].title}» importada` : `${created.length} listas importadas`);
        }}
      />
    </div>
  );
}

function NewListSheet({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (title: string, color: ListColor) => void }) {
  const [title, setTitle] = useState('');
  const [color, setColor] = useState<ListColor>(LIST_COLORS[0]);
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Nueva lista"
      footer={
        <button className="btn primary wide pressable" onClick={() => onCreate(title, color)}>
          Crear lista
        </button>
      }
    >
      <label className="field">
        <span>Nombre</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onCreate(title, color)}
          placeholder="Mercadona, farmacia…"
          enterKeyHint="done"
        />
      </label>
      <div className="field">
        <span>Color</span>
        <div className="color-picker">
          {LIST_COLORS.map((c) => (
            <button
              key={c}
              className={`color-swatch pressable ${color === c ? 'selected' : ''}`}
              style={{ background: colorVar(c) }}
              aria-label={c}
              aria-pressed={color === c}
              onClick={() => {
                tap();
                setColor(c);
              }}
            >
              {color === c && <IconCheck />}
            </button>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}

function ImportSheet({ open, onClose, onImport }: { open: boolean; onClose: () => void; onImport: (text: string) => void }) {
  const [text, setText] = useState('');
  const preview = useMemo(() => parseKestaText(text), [text]);
  const count = preview.reduce((n, l) => n + l.items.length, 0);
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Importar de Kesta"
      tall
      footer={
        <button className="btn primary wide pressable" disabled={count === 0} onClick={() => onImport(text)}>
          {count === 0 ? 'Importar' : `Importar ${count} artículo${count === 1 ? '' : 's'}`}
        </button>
      }
    >
      <p className="sheet-text">En Kesta abre la lista, toca «Copiar» y pega aquí el texto. Puedes pegar varias listas seguidas.</p>
      <textarea
        className="textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'*Mercadona*\n- Plátanos (6)\n- Arroz (1)'}
        rows={8}
      />
      {preview.length > 0 && (
        <p className="hint">
          {preview.map((l) => `${l.title}: ${l.items.length}`).join(' · ')}
        </p>
      )}
    </BottomSheet>
  );
}

/* ---------------- Detalle de una lista ---------------- */

function ListDetail({
  list,
  lists,
  frequent,
  onLists,
  onFrequent,
  onBack,
}: Pick<Props, 'lists' | 'frequent' | 'onLists' | 'onFrequent'> & { list: ShopList; onBack: () => void }) {
  const notify = useToast();
  const [name, setName] = useState('');
  const [qty, setQty] = useState(1);
  const query = useDeferredValue(name);
  const s = stats(list);
  const money = listPrice(list.items);

  // Pantalla encendida mientras la lista está abierta
  useEffect(() => {
    setKeepAwake(true);
    return () => {
      setKeepAwake(false);
    };
  }, []);

  const save = (next: ShopList) => onLists(updateList(lists, list.id, () => next));

  const add = (value: string, n = qty) => {
    if (!value.trim()) return;
    tap();
    save(addManual(list, value, n));
    onFrequent(recordFrequent(frequent, value));
    setName('');
    setQty(1);
  };

  const suggestions = useMemo(() => {
    const pending = new Set(list.items.filter((i) => !i.completed).map((i) => i.name.toLowerCase()));
    return filterFrequent(frequent, query)
      .filter((f) => !pending.has(f.name.toLowerCase()))
      .slice(0, 12);
  }, [frequent, query, list.items]);

  const toggle = (id: string) => {
    const next = toggleItem(list, id);
    save(next);
    if (stats(next).pending === 0 && next.items.length > 0) {
      success();
      notify('¡Lista completada!');
    } else tap();
  };

  const remove = (id: string, label: string) => {
    save(removeItem(list, id));
    notify(`${label} eliminado`, () => save(list));
  };

  const clear = () => {
    save(clearCompleted(list));
    notify(`${s.done} comprado${s.done === 1 ? '' : 's'} quitado${s.done === 1 ? '' : 's'}`, () => save(list));
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(listToText(list));
      notify('Lista copiada');
    } catch {
      notify('No se ha podido copiar');
    }
  };

  return (
    <div className="screen shop">
      <header className="shop-detail-top">
        <button className="round-sm pressable" aria-label="Volver a tus listas" onClick={onBack}>
          <IconBack />
        </button>
        <div className="shop-detail-title">
          <span className="list-dot" style={{ background: colorVar(list.color) }} />
          <h1 className="title">{list.title}</h1>
        </div>
        <button className="btn ghost pressable" onClick={copy} disabled={s.total === 0}>
          Copiar
        </button>
      </header>

      {s.total > 0 && (
        <div className="shop-progress">
          <div className="macro-bar-top">
            <span className="meal-sub">
              <span className="num">{s.done}</span> de <span className="num">{s.total}</span> comprados
            </span>
            <span className="num shop-pct" style={{ color: colorVar(list.color) }}>
              {s.pct}%
            </span>
          </div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${s.pct}%`, background: colorVar(list.color) }} />
          </div>
          {money.priced > 0 && (
            <p className="hint shop-money">
              {money.pending > 0 ? (
                <>
                  Te quedan <span className="num">≈ {formatEuros(money.pending, 2)}</span> de{' '}
                  <span className="num">{formatEuros(money.total, 2)}</span>
                </>
              ) : (
                <>
                  Total <span className="num">≈ {formatEuros(money.total, 2)}</span>
                </>
              )}
              {money.priced < s.total && ' · sin contar lo que has añadido tú'}
            </p>
          )}
        </div>
      )}

      <div className="card shop-add">
        <div className="input-row">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add(name)}
            placeholder="Añadir artículo…"
            enterKeyHint="done"
          />
          <button className="add-btn pressable" aria-label="Añadir" disabled={!name.trim()} onClick={() => add(name)}>
            <IconPlus />
          </button>
        </div>
        <div className="shop-add-row">
          <div className="stepper mini">
            <button className="pressable" aria-label="Restar" onClick={() => setQty((q) => Math.max(1, q - 1))}>
              <IconMinus />
            </button>
            <strong className="num">{qty}</strong>
            <button className="pressable" aria-label="Sumar" onClick={() => setQty((q) => q + 1)}>
              <IconPlus />
            </button>
          </div>
          <span className="hint">unidades</span>
        </div>
        {suggestions.length > 0 && (
          <div className="freq-chips no-scrollbar">
            {suggestions.map((f) => (
              <button key={f.name} className="tag pressable" onClick={() => add(f.name, 1)}>
                <IconPlus /> {f.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {s.total === 0 ? (
        <div className="card empty">
          <p>Esta lista está vacía.</p>
          <p className="hint center">Añade algo arriba o pasa alimentos desde la lista de la dieta, en Semana.</p>
        </div>
      ) : (
        groupItems(list).map(({ section, items }) => (
          <section key={section}>
            <h3 className="section-label">{section}</h3>
            <ul className="card food-list shop-items">
              {items.map((it) => {
                const food = it.foodId ? FOOD_BY_ID[it.foodId] : undefined;
                const amt = food && it.grams ? buyAmount(food, it.grams) : null;
                const price = shopItemPrice(it);
                return (
                  <li key={it.id}>
                    <SwipeRow
                      actions={[
                        ...(amt ? [] : [{ label: '+1', tone: 'neutral' as const, onAction: () => save(changeQty(list, it.id, 1)) }]),
                        { label: 'Eliminar', tone: 'danger' as const, onAction: () => remove(it.id, it.name) },
                      ]}
                      onTap={() => toggle(it.id)}
                    >
                      <div className={`shop-item ${it.completed ? 'done' : ''}`}>
                        <span
                          className={`check sm ${it.completed ? 'on' : ''}`}
                          style={it.completed ? { background: colorVar(list.color) } : undefined}
                          role="checkbox"
                          aria-checked={it.completed}
                        >
                          <IconCheck />
                        </span>
                        <span className="shop-name">
                          <span className="food-name">{it.name}</span>
                          {amt && (
                            <small>
                              {amt.detail}
                              {price !== null && <span className="num price-tag"> · {formatEuros(price, 2)}</span>}
                            </small>
                          )}
                        </span>
                        <span className="food-qty">
                          {amt ? (
                            <>
                              <span className="num">{amt.amount}</span> <span className="unit">{amt.unit}</span>
                            </>
                          ) : (
                            <>
                              <span className="unit">×</span>
                              <span className="num">{it.quantity}</span>
                            </>
                          )}
                        </span>
                      </div>
                    </SwipeRow>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      {s.done > 0 && (
        <div className="thumb-zone">
          <button className="btn secondary wide pressable" onClick={clear}>
            Quitar <span className="num">{s.done}</span> comprado{s.done === 1 ? '' : 's'}
          </button>
        </div>
      )}
    </div>
  );
}
