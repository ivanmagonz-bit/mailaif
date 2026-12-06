import { useEffect, useState } from 'react'
import { getPriceServer, normalizeUrl, pingPriceServer, savePriceServer } from '../../prices/client'
import { Button, FieldGroup, Sheet, TextField } from '../../ui/components'
import styles from './BackupSheets.module.css'

/** Configuración del servidor de precios propio (Cloudflare Worker con EODHD y CoinGecko). */
export function PriceServerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Precios automáticos">
      <PriceServerForm />
    </Sheet>
  )
}

/** Se monta al abrir la hoja, así cada apertura empieza limpia. */
function PriceServerForm() {
  const [url, setUrl] = useState('')
  const [key, setKey] = useState('')
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getPriceServer().then((c) => {
      setUrl(c?.url ?? '')
      setKey(c?.key ?? '')
    })
  }, [])

  const test = async () => {
    setBusy(true)
    setStatus(null)
    try {
      await pingPriceServer({ url: normalizeUrl(url), key: key.trim() })
      await savePriceServer({ url, key })
      setStatus({
        ok: true,
        text: 'Conectado y guardado. Los precios se actualizarán una vez al día al abrir la app.',
      })
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : 'No se pudo conectar' })
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    await savePriceServer(null)
    setUrl('')
    setKey('')
    setStatus({ ok: true, text: 'Servidor quitado. Los precios vuelven a ser manuales.' })
  }

  return (
    <>
      <div className={styles.body}>
        <p className={styles.text}>
          Tu propio servidor de precios en Cloudflare (gratis) consulta EODHD para fondos y ETF por
          ISIN y CoinGecko para cripto. Solo envía el ISIN o el nombre de la moneda, nunca tus
          importes.
        </p>
        <FieldGroup>
          <TextField
            label="Dirección"
            value={url}
            onChange={setUrl}
            placeholder="mailaif-precios.tu-usuario.workers.dev"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <TextField
            label="Clave de la app"
            type="password"
            value={key}
            onChange={setKey}
            autoComplete="off"
            hint="La misma que pusiste como APP_KEY en Cloudflare."
          />
        </FieldGroup>
        {status ? (
          <p className={status.ok ? styles.ok : styles.error} role="status">
            {status.text}
          </p>
        ) : null}
        <Button block disabled={!url.trim() || !key.trim() || busy} onClick={test}>
          {busy ? 'Probando…' : 'Probar y guardar'}
        </Button>
        {url ? (
          <Button block variant="plain" onClick={remove}>
            Quitar servidor
          </Button>
        ) : null}
      </div>
    </>
  )
}
