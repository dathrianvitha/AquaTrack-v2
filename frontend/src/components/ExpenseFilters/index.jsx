import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { Select } from '../Select';
import { Input } from '../Input';
import { Button } from '../Button';
import { EXPENSE_CATEGORY_OPTIONS } from '../../constants/expenseData';
import { useSites } from '../../context/SiteContext';
import { useTanks } from '../../context/TankContext';

/**
 * Reusable ExpenseFilters component for filtering expenses by category, site, and tank.
 */
export const ExpenseFilters = ({
  categoryFilter = '',
  onCategoryChange,
  siteFilter = '',
  onSiteChange,
  tankFilter = '',
  onTankChange,
  dateFilter = '',
  onDateChange,
  onReset,
  className = '',
}) => {
  const { sites = [] } = useSites();
  const { tanks = [] } = useTanks();

  // 1. Build Site Options
  const siteOptions = [
    { value: '', label: 'All Sites' },
    ...(sites || []).map((s) => ({
      value: String(s.id),
      label: s.siteName || s.name || 'Site',
    })),
  ];

  // 2. Filter Tanks based on selected site & Build Tank Options
  const filteredTanks = siteFilter
    ? (tanks || []).filter((t) => String(t.siteId) === String(siteFilter))
    : tanks || [];

  const tankOptions = [
    { value: '', label: 'All Tanks' },
    ...filteredTanks.map((t) => {
      const rawName = t.name || t.tankName || 'Tank';
      const cleanName = rawName.replace(/\s*\([^)]*\)/g, '').trim() || rawName;
      const siteName = t.siteName || t.site?.siteName || '';

      // When All Sites is selected, show tank with its site name e.g. "K1 — Site 1"
      const label = (!siteFilter && siteName)
        ? `${cleanName} — ${siteName}`
        : cleanName;

      return { value: String(t.id), label };
    }),
  ];

  const categoryOptions = [
    { value: '', label: 'Select Category' },
    ...EXPENSE_CATEGORY_OPTIONS,
  ];

  const hasActiveFilters = Boolean(categoryFilter || siteFilter || tankFilter || dateFilter);

  return (
    <div className={`flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface border border-border rounded-xl p-4 shadow-xs ${className}`}>
      {/* Category, Site, and Tank Dropdowns */}
      <div className="flex flex-wrap items-center gap-3 flex-1">
        {/* Category Select */}
        <div className="w-44 sm:w-52">
          <Select
            value={categoryFilter}
            onChange={(e) => onCategoryChange && onCategoryChange(e.target.value)}
            options={categoryOptions}
            placeholder=""
            fullWidth
          />
        </div>

        {/* Site Select */}
        <div className="w-40 sm:w-48">
          <Select
            value={siteFilter}
            onChange={(e) => onSiteChange && onSiteChange(e.target.value)}
            options={siteOptions}
            placeholder=""
            fullWidth
          />
        </div>

        {/* Tank Select */}
        <div className="w-44 sm:w-52">
          <Select
            value={tankFilter}
            onChange={(e) => onTankChange && onTankChange(e.target.value)}
            options={tankOptions}
            placeholder=""
            fullWidth
          />
        </div>

        {/* Date Filter */}
        <div className="flex items-center gap-1.5">
          <div className="w-44 sm:w-48">
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => onDateChange && onDateChange(e.target.value)}
              placeholder="Select Date"
              aria-label="Filter by date"
              className="text-xs"
            />
          </div>
          {dateFilter && (
            <button
              type="button"
              onClick={() => onDateChange && onDateChange('')}
              className="p-2 rounded-lg border border-border bg-surface text-text-secondary hover:text-danger hover:border-danger/40 transition-colors cursor-pointer shrink-0"
              title="Clear date filter"
              aria-label="Clear date filter"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            icon={<RotateCcw className="w-3.5 h-3.5 text-danger" />}
            className="text-xs text-danger font-medium hover:bg-danger-light/50 shrink-0"
            title="Reset Filters"
          >
            Reset Filters
          </Button>
        )}
      </div>
    </div>
  );
};

export default ExpenseFilters;
