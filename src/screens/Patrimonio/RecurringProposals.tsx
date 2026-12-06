import { useLiveQuery } from 'dexie-react-hooks'
import { Repeat } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { AppData } from '../../db/hooks'
import { addTransaction, getMeta, setMeta } from '../../db/repo'
import { formatDate, monthOf, todayIso } from '../../domain/dates'
import { formatCents } from '../../domain/money'
import { pendingRecurring, type RecurringProposal } from '../../domain/recurring'
import { Button, Card, SectionHeader } from '../../ui/components'
import styles from './RecurringProposals.module.css'

const DISMISSED_KEY = 'dismissedRecurring'

/** Propone (no crea) las aportaciones recurrentes pendientes del mes (F1.10). */
export function RecurringProposals({ data }: { data: AppData }) {
  const navigate = useNavigate()
  const dismissed = useLiveQuery(
    async () => new Set((await getMeta<string[]>(DISMISSED_KEY)) ?? []),
    [],
  )
  if (!dismissed) return null

  const today = todayIso()
  const proposals = pendingRecurring({
    rules: data.rules,
    transactions: data.transactions,
    today,
    dismissed,
  }).filter((p) => data.assets.some((a) => a.id === p.rule.assetId && !a.archived))
  if (proposals.length === 0) return null

  const dismiss = async (p: RecurringProposal) => {
    const month = monthOf(today)
    // Solo guardamos las del mes en curso para que la lista no crezca sin fin.
    const keep = [...dismissed].filter((k) => k.endsWith(`|${month}`))
    await setMeta(DISMISSED_KEY, [...keep, `${p.rule.id}|${month}`])
  }

  const confirm = async (p: RecurringProposal) => {
    const asset = data.assets.find((a) => a.id === p.rule.assetId)
    if (!asset) return
    if (asset.valuationMode === 'balance') {
      await addTransaction({
        assetId: asset.id,
        kind: 'deposit',
        date: p.date,
        amountCents: p.rule.amountCents,
        recurringRuleId: p.rule.id,
      })
    } else {
      // En compras hacen falta unidades o precio: se abre el formulario ya relleno.
      navigate(
        `/anadir?activo=${asset.id}&importe=${p.rule.amountCents}&fecha=${p.date}&regla=${p.rule.id}`,
      )
    }
  }

  return (
    <>
      <SectionHeader title="Pendiente de confirmar" />
      <Card flush>
        <ul className={styles.list}>
          {proposals.map((p) => {
            const asset = data.assets.find((a) => a.id === p.rule.assetId)
            return (
              <li key={p.rule.id} className={styles.item}>
                <Repeat size={20} className={styles.icon} aria-hidden />
                <div className={styles.text}>
                  <p className={styles.title}>
                    {formatCents(p.rule.amountCents)} en {asset?.name}
                  </p>
                  <p className={styles.sub}>Aportación mensual del {formatDate(p.date)}</p>
                </div>
                <div className={styles.buttons}>
                  <Button size="small" variant="plain" onClick={() => dismiss(p)}>
                    Omitir
                  </Button>
                  <Button size="small" onClick={() => confirm(p)}>
                    Confirmar
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      </Card>
    </>
  )
}
