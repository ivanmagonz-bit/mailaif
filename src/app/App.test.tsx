import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppRoutes } from './App'

describe('Navegación por pestañas', () => {
  it('muestra las cuatro pestañas y navega entre ellas', () => {
    render(
      <MemoryRouter>
        <AppRoutes />
      </MemoryRouter>,
    )
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    expect(nav).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Patrimonio' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Patrimonio' })).toHaveAttribute('aria-current', 'page')

    fireEvent.click(screen.getByRole('link', { name: 'Activos' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Activos' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Añadir' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Añadir' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Ajustes' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeInTheDocument()
  })

  it('redirige rutas desconocidas a Patrimonio', () => {
    render(
      <MemoryRouter initialEntries={['/no-existe']}>
        <AppRoutes />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Patrimonio' })).toBeInTheDocument()
  })
})
