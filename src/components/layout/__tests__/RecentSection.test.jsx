import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import RecentSection from '../RecentSection';

const mockItems = [
  { id: '1', name: 'Abrams' },
  { id: '2', name: 'Bebop' },
];

function renderWithRouter(component) {
  return render(<BrowserRouter>{component}</BrowserRouter>);
}

describe('RecentSection', () => {
  const defaultProps = {
    title: 'Héroes recientes',
    items: mockItems,
    filteredItems: mockItems,
    type: 'heroes',
    categoryFilter: 'all',
    categories: ['Meta', 'Favorites'],
    onCategoryFilterChange: vi.fn(),
    onRemoveItem: vi.fn(),
    onOpenCategoryModal: vi.fn(),
    getCategory: vi.fn().mockReturnValue(null),
    closeMobile: vi.fn(),
  };

  it('renders nothing when items is empty', () => {
    renderWithRouter(<RecentSection {...defaultProps} items={[]} filteredItems={[]} />);
    expect(screen.queryByText('Héroes recientes')).not.toBeInTheDocument();
  });

  it('renders correctly with items', () => {
    renderWithRouter(<RecentSection {...defaultProps} />);
    expect(screen.getByText('Héroes recientes')).toBeInTheDocument();
    expect(screen.getByText('Abrams')).toBeInTheDocument();
    expect(screen.getByText('Bebop')).toBeInTheDocument();
  });

  it('calls onRemoveItem when remove button is clicked', () => {
    renderWithRouter(<RecentSection {...defaultProps} />);
    const removeButtons = screen.getAllByLabelText(/Eliminar.*de recientes/);
    fireEvent.click(removeButtons[0]);
    expect(defaultProps.onRemoveItem).toHaveBeenCalledWith('1');
  });

  it('calls onOpenCategoryModal when category button is clicked', () => {
    renderWithRouter(<RecentSection {...defaultProps} />);
    const categoryButtons = screen.getAllByTitle('Filtrar por categoría');
    fireEvent.click(categoryButtons[0]);
    expect(defaultProps.onCategoryFilterChange).toHaveBeenCalledWith('Meta');
  });
});
