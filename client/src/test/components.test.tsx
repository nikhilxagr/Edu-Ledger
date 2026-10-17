import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { CurrencyDisplay } from '../components/ui/CurrencyDisplay';
import { StatCard } from '../components/ui/StatCard';
import { Home } from 'lucide-react';

describe('UI Design System Components', () => {
  it('renders StatusBadge with accessible label', () => {
    render(<StatusBadge status="Paid" variant="paid" />);
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });

  it('renders CurrencyDisplay with formatted INR', () => {
    render(<CurrencyDisplay amount={2600} />);
    expect(screen.getByText(/2,600/)).toBeInTheDocument();
  });

  it('renders StatCard with title, formatted amount, and subtitle', () => {
    render(
      <StatCard
        title="Hostel Room Fee"
        amount={2600}
        subtitle="Standard Room Allocation"
        icon={<Home data-testid="hostel-icon" />}
      />
    );

    expect(screen.getByText('Hostel Room Fee')).toBeInTheDocument();
    expect(screen.getByText(/2,600/)).toBeInTheDocument();
    expect(screen.getByText('Standard Room Allocation')).toBeInTheDocument();
  });
});
