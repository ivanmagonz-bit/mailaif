import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { AmountInput } from './AmountInput'
import { SegmentedControl } from './SegmentedControl'
import { Sheet } from './Sheet'

describe('SegmentedControl', () => {
  const options = [
    { value: 'buy', label: 'Compra' },
    { value: 'sell', label: 'Venta' },
  ] as const

  function Harness() {
    const [value, setValue] = useState<'buy' | 'sell'>('buy')
    return <SegmentedControl label="Tipo" options={options} value={value} onChange={setValue} />
  }

  it('marca la opción seleccionada y cambia al pulsar', () => {
    render(<Harness />)
    expect(screen.getByRole('radio', { name: 'Compra' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Venta' }))
    expect(screen.getByRole('radio', { name: 'Venta' })).toHaveAttribute('aria-checked', 'true')
  })

  it('se mueve con las flechas del teclado', () => {
    render(<Harness />)
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowRight' })
    expect(screen.getByRole('radio', { name: 'Venta' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowRight' })
    expect(screen.getByRole('radio', { name: 'Compra' })).toHaveAttribute('aria-checked', 'true')
  })
})

describe('AmountInput', () => {
  it('convierte el texto a céntimos', () => {
    const onChange = vi.fn()
    render(<AmountInput label="Importe" value={null} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Importe'), { target: { value: '1.234,56' } })
    expect(onChange).toHaveBeenLastCalledWith(123456)
  })

  it('marca error y devuelve null si no es válido', () => {
    const onChange = vi.fn()
    render(<AmountInput label="Importe" value={null} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Importe'), { target: { value: '12,345' } })
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('rechaza negativos salvo que se permitan', () => {
    const onChange = vi.fn()
    render(<AmountInput label="Importe" value={null} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Importe'), { target: { value: '-5' } })
    expect(onChange).toHaveBeenLastCalledWith(null)
  })
})

describe('Sheet', () => {
  it('se cierra con Escape y con el botón', () => {
    const onClose = vi.fn()
    render(
      <MemoryRouter>
        <Sheet open onClose={onClose} title="Detalle">
          <p>Contenido</p>
        </Sheet>
      </MemoryRouter>,
    )
    expect(screen.getByRole('dialog', { name: 'Detalle' })).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('no renderiza nada cerrada', () => {
    render(
      <Sheet open={false} onClose={() => {}} title="Detalle">
        <p>Contenido</p>
      </Sheet>,
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
