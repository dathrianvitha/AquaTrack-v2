import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ArrowLeft, Landmark, Calendar, IndianRupee, Eye, Trash2, Edit2, CheckCircle2, Clock } from 'lucide-react';

import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { Badge } from '../../components/Badge';
import { ConfirmationDialog } from '../../components/ConfirmationDialog';
import { PasswordConfirmationModal } from '../../components/PasswordConfirmationModal';
import { EmptyState } from '../../components/EmptyState';

import { usePondLeases } from '../../context/PondLeaseContext';
import { useTanks } from '../../context/TankContext';
import { useSites } from '../../context/SiteContext';

export default function PondLeaseManagement() {
  const navigate = useNavigate();
  const { leases, loading, addLease, updateLease, deleteLease, getLeaseCropAllocations } = usePondLeases();
  const { tanks } = useTanks();
  const { sites = [] } = useSites();

  // Site & Tank Filter State
  const [selectedSiteFilter, setSelectedSiteFilter] = useState('ALL');
  const [selectedTankFilter, setSelectedTankFilter] = useState('ALL');

  // Dynamic Site Filter Options
  const siteFilterOptions = useMemo(() => {
    return [
      { value: 'ALL', label: 'All Sites' },
      ...sites.map((s) => ({
        value: String(s.id),
        label: s.siteName || s.name || 'Site',
      })),
    ];
  }, [sites]);

  // Tanks filtered by selected site ID
  const siteTanksForFilter = useMemo(() => {
    if (!selectedSiteFilter || selectedSiteFilter === 'ALL') return tanks;
    const filterSiteIdStr = String(selectedSiteFilter);
    return tanks.filter((t) => String(t.siteId || t.site?.id || '') === filterSiteIdStr);
  }, [tanks, selectedSiteFilter]);

  // Dynamic Tank Filter Options (respecting selected site)
  const tankFilterOptions = useMemo(() => {
    return [
      { value: 'ALL', label: 'All Tanks' },
      ...(siteTanksForFilter || []).map((t) => {
        const rawName = t.tankName || t.name || 'Tank';
        const siteName = t.site?.siteName || t.siteName || '';
        const label = (selectedSiteFilter === 'ALL' && siteName)
          ? `${rawName} — ${siteName}`
          : rawName;
        return {
          value: String(t.id),
          label,
        };
      }),
    ];
  }, [siteTanksForFilter, selectedSiteFilter]);

  const handleSiteFilterChange = (newSiteId) => {
    setSelectedSiteFilter(newSiteId);
    if (selectedTankFilter !== 'ALL' && newSiteId !== 'ALL') {
      const matchingTank = (tanks || []).find(
        (t) => String(t.id) === String(selectedTankFilter)
      );
      const tankSiteId = String(matchingTank?.siteId || matchingTank?.site?.id || '');
      if (!matchingTank || tankSiteId !== String(newSiteId)) {
        setSelectedTankFilter('ALL');
      }
    }
  };

  // Leases filtered by selected site ID and/or selected tank ID
  const filteredLeases = useMemo(() => {
    let result = leases;

    if (selectedSiteFilter && selectedSiteFilter !== 'ALL') {
      const filterSiteIdStr = String(selectedSiteFilter);
      const siteTankIds = new Set(siteTanksForFilter.map((t) => String(t.id)));

      result = result.filter((lease) => {
        const leaseTankSiteId = String(lease.tank?.siteId || lease.tank?.site?.id || '');
        if (leaseTankSiteId && leaseTankSiteId === filterSiteIdStr) {
          return true;
        }
        const leaseTankId = String(lease.tankId || lease.tank?.id || '');
        return siteTankIds.has(leaseTankId);
      });
    }

    if (selectedTankFilter && selectedTankFilter !== 'ALL') {
      const filterTankIdStr = String(selectedTankFilter);
      result = result.filter(
        (lease) => String(lease.tankId || lease.tank?.id || '') === filterTankIdStr
      );
    }

    return result;
  }, [leases, siteTanksForFilter, selectedSiteFilter, selectedTankFilter]);

  // Modals & Active View State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLease, setEditingLease] = useState(null);
  const [activeTab, setActiveTab] = useState('siteLease'); // 'siteLease' (First Tab) or 'pondLease' (Second Tab)

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [deletingLease, setDeletingLease] = useState(null);

  const [selectedLeaseDetails, setSelectedLeaseDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // First Tab State: Site Lease Details
  const [siteFormData, setSiteFormData] = useState({
    siteId: '',
    acres: '1',
    amountPerAcre: '',
    leaseStartDate: '',
    leaseEndDate: '',
    remarks: '',
    notes: '',
  });
  const [siteFormError, setSiteFormError] = useState('');

  // Second Tab State: Existing Pond Lease Form
  const [formData, setFormData] = useState({
    tankId: '',
    totalLeaseAmount: '',
    leaseStartDate: '',
    leaseEndDate: '',
    remarks: '',
  });

  const [formError, setFormError] = useState('');

  // Calculate total lease amount: Tank Registered Area (from selected tank) * Amount Per Acre (from Step 1)
  const calculateTotalLeaseAmount = (tankId, amountPerAcre) => {
    const cost = parseFloat(amountPerAcre);
    if (isNaN(cost) || cost <= 0 || !tankId) return null;
    const selectedTank = tanks.find((t) => String(t.id) === String(tankId));
    if (!selectedTank) return null;
    const area = parseFloat(selectedTank.area);
    if (isNaN(area) || area <= 0) return null;
    return Math.round(area * cost * 100) / 100;
  };

  const handleSiteChange = (val) => {
    setSiteFormData((prev) => ({ ...prev, siteId: val }));
    const siteTanks = val
      ? tanks.filter((t) => String(t.siteId || t.site?.id) === String(val))
      : tanks;
    const defaultTank = siteTanks[0] || null;
    const defaultTankId = defaultTank ? String(defaultTank.id) : '';
    const total = calculateTotalLeaseAmount(defaultTankId, siteFormData.amountPerAcre);
    setFormData((fPrev) => ({
      ...fPrev,
      tankId: defaultTankId,
      totalLeaseAmount: total !== null ? String(total) : fPrev.totalLeaseAmount,
    }));
  };

  const handleAcresChange = (val) => {
    setSiteFormData((prev) => ({ ...prev, acres: val }));
  };

  const handleAmountPerAcreChange = (val) => {
    setSiteFormData((prev) => ({ ...prev, amountPerAcre: val }));
    const total = calculateTotalLeaseAmount(formData.tankId, val);
    if (total !== null) {
      setFormData((fPrev) => ({ ...fPrev, totalLeaseAmount: String(total) }));
    }
  };

  const handleTankChange = (tankId) => {
    const total = calculateTotalLeaseAmount(tankId, siteFormData.amountPerAcre);
    setFormData((prev) => ({
      ...prev,
      tankId,
      ...(total !== null ? { totalLeaseAmount: String(total) } : {}),
    }));
  };

  // Calculate live days & daily cost for form preview
  const formCalculations = useMemo(() => {
    if (!formData.leaseStartDate || !formData.leaseEndDate || !formData.totalLeaseAmount) {
      return { totalDays: 0, dailyCost: 0 };
    }

    const start = new Date(formData.leaseStartDate);
    const end = new Date(formData.leaseEndDate);
    start.setUTCHours(0, 0, 0, 0);
    end.setUTCHours(0, 0, 0, 0);

    if (end < start) {
      return { totalDays: 0, dailyCost: 0 };
    }

    const diffTime = end.getTime() - start.getTime();
    const totalDays = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
    const amount = parseFloat(formData.totalLeaseAmount) || 0;
    const dailyCost = totalDays > 0 ? (amount / totalDays) : 0;

    return { totalDays, dailyCost };
  }, [formData.leaseStartDate, formData.leaseEndDate, formData.totalLeaseAmount]);

  // Open Add Form: First tab is active
  const handleOpenAdd = () => {
    setEditingLease(null);
    setActiveTab('siteLease');
    const initialSiteId = sites[0]?.id ? String(sites[0].id) : '';
    const siteTanks = initialSiteId
      ? tanks.filter((t) => String(t.siteId || t.site?.id) === String(initialSiteId))
      : tanks;
    const defaultTank = siteTanks[0] || null;
    const defaultTankId = defaultTank ? String(defaultTank.id) : '';

    setSiteFormData({
      siteId: initialSiteId,
      acres: '1',
      amountPerAcre: '',
      leaseStartDate: new Date().toISOString().split('T')[0],
      leaseEndDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      remarks: '',
      notes: '',
    });
    setSiteFormError('');
    setFormData({
      tankId: defaultTankId,
      totalLeaseAmount: '',
      leaseStartDate: new Date().toISOString().split('T')[0],
      leaseEndDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      remarks: '',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  // Open Edit Form: Second tab is active for editing pond lease
  const handleOpenEdit = (lease) => {
    setEditingLease(lease);
    setActiveTab('pondLease');
    const leaseSiteId = lease.tank?.siteId || lease.tank?.site?.id || '';
    const leaseTankArea = lease.tank?.area ? parseFloat(lease.tank.area) : 0;
    const derivedAmountPerAcre = (leaseTankArea > 0 && lease.totalLeaseAmount)
      ? Math.round((lease.totalLeaseAmount / leaseTankArea) * 100) / 100
      : '';

    setSiteFormData({
      siteId: leaseSiteId ? String(leaseSiteId) : (sites[0]?.id ? String(sites[0].id) : ''),
      acres: leaseTankArea > 0 ? String(leaseTankArea) : '1',
      amountPerAcre: derivedAmountPerAcre ? String(derivedAmountPerAcre) : '',
      leaseStartDate: lease.leaseStartDate ? new Date(lease.leaseStartDate).toISOString().split('T')[0] : '',
      leaseEndDate: lease.leaseEndDate ? new Date(lease.leaseEndDate).toISOString().split('T')[0] : '',
      remarks: lease.remarks || '',
      notes: '',
    });

    setFormData({
      tankId: lease.tankId ? String(lease.tankId) : '',
      totalLeaseAmount: lease.totalLeaseAmount ? String(lease.totalLeaseAmount) : '',
      leaseStartDate: lease.leaseStartDate ? new Date(lease.leaseStartDate).toISOString().split('T')[0] : '',
      leaseEndDate: lease.leaseEndDate ? new Date(lease.leaseEndDate).toISOString().split('T')[0] : '',
      remarks: lease.remarks || '',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  // Navigate from First Tab to Second Tab
  const handleContinueToPondLease = (e) => {
    if (e) e.preventDefault();
    setSiteFormError('');

    if (!siteFormData.siteId) {
      setSiteFormError('Please select a registered site.');
      return;
    }
    const a = parseFloat(siteFormData.acres);
    if (isNaN(a) || a <= 0) {
      setSiteFormError('No. of acres must be greater than 0.');
      return;
    }
    const cost = parseFloat(siteFormData.amountPerAcre);
    if (isNaN(cost) || cost <= 0) {
      setSiteFormError('Amount per acre must be greater than 0.');
      return;
    }
    if (!siteFormData.leaseStartDate || !siteFormData.leaseEndDate) {
      setSiteFormError('Please enter both lease start date and end date.');
      return;
    }
    if (new Date(siteFormData.leaseEndDate) < new Date(siteFormData.leaseStartDate)) {
      setSiteFormError('Lease end date cannot be earlier than lease start date.');
      return;
    }

    const siteTanks = siteFormData.siteId
      ? tanks.filter((t) => String(t.siteId || t.site?.id) === String(siteFormData.siteId))
      : tanks;
    const isCurrentTankInSite = siteTanks.some((t) => String(t.id) === String(formData.tankId));
    const targetTank = isCurrentTankInSite
      ? tanks.find((t) => String(t.id) === String(formData.tankId))
      : (siteTanks[0] || null);

    const targetTankId = targetTank ? String(targetTank.id) : '';
    const total = calculateTotalLeaseAmount(targetTankId, siteFormData.amountPerAcre);

    setFormData((prev) => ({
      ...prev,
      tankId: targetTankId,
      leaseStartDate: siteFormData.leaseStartDate || prev.leaseStartDate,
      leaseEndDate: siteFormData.leaseEndDate || prev.leaseEndDate,
      ...(total !== null ? { totalLeaseAmount: String(total) } : {}),
      ...(siteFormData.remarks && !prev.remarks ? { remarks: siteFormData.remarks } : {}),
    }));
    setActiveTab('pondLease');
  };

  // Save Form Handler
  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.tankId) {
      setFormError('Please select a tank/pond.');
      return;
    }
    const amount = parseFloat(formData.totalLeaseAmount);
    if (!amount || amount <= 0) {
      setFormError('Total lease amount must be greater than 0.');
      return;
    }
    if (!formData.leaseStartDate || !formData.leaseEndDate) {
      setFormError('Please enter both lease start date and end date.');
      return;
    }
    if (new Date(formData.leaseEndDate) < new Date(formData.leaseStartDate)) {
      setFormError('Lease end date cannot be before lease start date.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingLease) {
        await updateLease(editingLease.id, formData);
      } else {
        await addLease(formData);
      }
      setIsFormOpen(false);
      setEditingLease(null);
    } catch (err) {
      setFormError(err.message || 'Failed to save pond lease');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAcceptDeleteStep1 = () => {
    setIsDeleteOpen(false);
    setIsPasswordOpen(true);
  };

  const handleFinalDeleteWithPassword = async (password) => {
    if (deletingLease) {
      await deleteLease(deletingLease.id, password);
      setIsPasswordOpen(false);
      setDeletingLease(null);
      if (selectedLeaseDetails?.lease?.id === deletingLease.id) {
        setSelectedLeaseDetails(null);
      }
    }
  };

  // View Details Handler
  const handleViewDetails = async (lease) => {
    setDetailsLoading(true);
    try {
      const details = await getLeaseCropAllocations(lease.id);
      setSelectedLeaseDetails(details);
    } catch (err) {
      console.error('Error loading crop allocations:', err);
    } finally {
      setDetailsLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. PAGE HEADER */}
      <PageHeader
        title="Pond Lease Management"
        subtitle="Manage tank & pond leases, track daily cost distribution, and view crop-wise cost allocations based on active date overlaps."
        actions={
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/expenses')}
              icon={<ArrowLeft className="w-4 h-4" />}
              className="font-semibold shadow-xs"
            >
              Back to Expenses
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenAdd}
              icon={<Plus className="w-4 h-4" />}
              className="font-semibold shadow-xs"
            >
              Add New Pond Lease
            </Button>
          </div>
        }
      />

      {/* 2. LEASE SUMMARY STATS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <Card padding="compact" className="border-border/80 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Landmark className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase text-text-secondary tracking-wider block">Active Pond Leases</span>
              <span className="text-lg font-bold text-text-primary tracking-tight">{filteredLeases.length} Leases</span>
            </div>
          </div>
        </Card>

        <Card padding="compact" className="border-border/80 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <IndianRupee className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase text-text-secondary tracking-wider block">Total Lease Outlay</span>
              <span className="text-lg font-bold text-text-primary tracking-tight">
                ₹{filteredLeases.reduce((sum, l) => sum + (l.totalLeaseAmount || 0), 0).toLocaleString()}
              </span>
            </div>
          </div>
        </Card>

        <Card padding="compact" className="border-border/80 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase text-text-secondary tracking-wider block">Assigned Farm Tanks</span>
              <span className="text-lg font-bold text-text-primary tracking-tight">
                {new Set(filteredLeases.map((l) => String(l.tankId || l.tank?.id))).size} / {siteTanksForFilter.length} Tanks
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* 3. MAIN POND LEASE TABLE */}
      <Card padding="none" className="border-border/80 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/50">
          <div>
            <h2 className="text-base font-semibold text-text-primary">Pond Leases Overview</h2>
            <span className="text-xs text-text-secondary font-medium">{filteredLeases.length} records found</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Site Filter:</span>
              <select
                className="px-3 py-1.5 text-xs font-semibold border border-border rounded-lg bg-white text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary shadow-2xs cursor-pointer"
                value={selectedSiteFilter}
                onChange={(e) => handleSiteFilterChange(e.target.value)}
              >
                {siteFilterOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="pond-lease-tank-filter"
                className="text-xs font-semibold text-text-secondary uppercase tracking-wider"
              >
                Select Tank:
              </label>
              <select
                id="pond-lease-tank-filter"
                className="px-3 py-1.5 text-xs font-semibold border border-border rounded-lg bg-white text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary shadow-2xs cursor-pointer"
                value={selectedTankFilter}
                onChange={(e) => setSelectedTankFilter(e.target.value)}
              >
                {tankFilterOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-text-secondary text-sm">Loading pond leases...</div>
        ) : filteredLeases.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-gray-50/80 text-text-secondary border-b border-border text-[11px] uppercase tracking-wider font-semibold">
                  <th className="py-3 px-6">Tank / Pond</th>
                  <th className="py-3 px-6">Lease Amount</th>
                  <th className="py-3 px-6">Start Date</th>
                  <th className="py-3 px-6">End Date</th>
                  <th className="py-3 px-6">Duration</th>
                  <th className="py-3 px-6">Daily Cost</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredLeases.map((lease) => (
                  <tr key={lease.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-text-primary">
                      {lease.tank?.tankName || 'Tank'}
                      {lease.tank?.site?.siteName && (
                        <span className="block text-xs font-normal text-text-secondary">
                          {lease.tank.site.siteName}
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-6 font-bold text-emerald-700">
                      ₹{(lease.totalLeaseAmount || 0).toLocaleString()}
                    </td>
                    <td className="py-4 px-6 text-text-secondary">{formatDate(lease.leaseStartDate)}</td>
                    <td className="py-4 px-6 text-text-secondary">{formatDate(lease.leaseEndDate)}</td>
                    <td className="py-4 px-6 font-medium text-text-primary">
                      {lease.totalLeaseDays} Days
                    </td>
                    <td className="py-4 px-6 font-semibold text-teal-700">
                      ₹{Math.round(lease.dailyLeaseCost || 0).toLocaleString()}/day
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleViewDetails(lease)}
                          icon={<Eye className="w-3.5 h-3.5" />}
                        >
                          View Details
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(lease)}
                          className="text-text-secondary hover:text-text-primary p-1.5"
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDeletingLease(lease);
                            setIsDeleteOpen(true);
                          }}
                          className="text-red-500 hover:text-red-700 p-1.5"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8">
            <EmptyState
              title={
                selectedSiteFilter !== 'ALL' || selectedTankFilter !== 'ALL'
                  ? "No Pond Leases Found for Selected Filters"
                  : "No Pond Leases Configured"
              }
              description={
                selectedSiteFilter !== 'ALL' || selectedTankFilter !== 'ALL'
                  ? "There are no pond lease records matching the selected site or tank filter."
                  : "Add a lease duration and total lease cost for your farm tanks to automatically compute daily and crop-wise lease cost allocation."
              }
              actionLabel={selectedSiteFilter !== 'ALL' || selectedTankFilter !== 'ALL' ? undefined : "Add New Pond Lease"}
              onAction={selectedSiteFilter !== 'ALL' || selectedTankFilter !== 'ALL' ? undefined : handleOpenAdd}
            />
          </div>
        )}
      </Card>

      {/* 4. DETAILED CROP-WISE LEASE ALLOCATION VIEW */}
      {selectedLeaseDetails && (
        <Card padding="relaxed" className="border-emerald-200 bg-emerald-50/10 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="success" size="md">Tank Lease Allocation</Badge>
                <h3 className="text-xl font-bold text-text-primary">
                  {selectedLeaseDetails.lease?.tank?.tankName || 'Selected Tank'}
                </h3>
              </div>
              <p className="text-xs text-text-secondary mt-1">
                Lease Period: {formatDate(selectedLeaseDetails.lease?.leaseStartDate)} → {formatDate(selectedLeaseDetails.lease?.leaseEndDate)}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedLeaseDetails(null)}
            >
              Close Details
            </Button>
          </div>

          {/* Lease Summary Metrics Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-white rounded-xl border border-border/80 shadow-2xs">
            <div>
              <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider block">Total Lease Amount</span>
              <span className="text-base font-bold text-text-primary">
                ₹{(selectedLeaseDetails.lease?.totalLeaseAmount || 0).toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider block">Total Lease Days</span>
              <span className="text-base font-bold text-text-primary">
                {selectedLeaseDetails.totalLeaseDays} Days
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider block">Daily Lease Cost</span>
              <span className="text-base font-bold text-teal-700">
                ₹{Math.round(selectedLeaseDetails.dailyLeaseCost || 0).toLocaleString()} / day
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider block">Associated Crops</span>
              <span className="text-base font-bold text-text-primary">
                {selectedLeaseDetails.cropAllocations?.length || 0} Crops
              </span>
            </div>
          </div>

          {/* Detailed Crop Allocation Table */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-text-primary flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" />
              Crop-Wise Cost Allocation Table
            </h4>

            {selectedLeaseDetails.cropAllocations?.length > 0 ? (
              <div className="overflow-x-auto bg-white rounded-xl border border-border/80">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-text-secondary border-b border-border text-[11px] uppercase tracking-wider font-semibold">
                      <th className="py-3 px-6">Crop / Batch</th>
                      <th className="py-3 px-6">Stocking Date</th>
                      <th className="py-3 px-6">Crop Status</th>
                      <th className="py-3 px-6">Crop End Date / Today</th>
                      <th className="py-3 px-6">Overlapping Days</th>
                      <th className="py-3 px-6">Allocated Lease Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {selectedLeaseDetails.cropAllocations.map((crop) => (
                      <tr key={crop.cropId} className="hover:bg-gray-50/50">
                        <td className="py-4 px-6 font-semibold text-text-primary">
                          {crop.cropName}
                          <span className="block text-xs font-normal text-text-secondary">
                            Seed: {crop.seedVariety}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-text-secondary">{formatDate(crop.stockingDate)}</td>
                        <td className="py-4 px-6">
                          {crop.cropStatus === 'ACTIVE' ? (
                            <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>ACTIVE</Badge>
                          ) : (
                            <Badge variant="neutral" icon={<Clock className="w-3 h-3" />}>COMPLETED</Badge>
                          )}
                        </td>
                        <td className="py-4 px-6 font-medium text-text-primary">
                          {crop.cropStatus === 'ACTIVE' ? (
                            <span className="text-emerald-700 font-semibold flex items-center gap-1">
                              Today ({formatDate(crop.cropEndDate)})
                            </span>
                          ) : (
                            formatDate(crop.cropEndDate)
                          )}
                        </td>
                        <td className="py-4 px-6 font-bold text-text-primary">
                          {crop.overlappingDays} Days
                        </td>
                        <td className="py-4 px-6 font-bold text-emerald-700 text-base">
                          ₹{crop.allocatedLeaseCost.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="bg-white p-6 rounded-xl border border-border/80 text-center text-text-secondary text-sm">
                No crops logged for this tank during the lease period.
              </div>
            )}
          </div>
        </Card>
      )}

      {/* 5. ADD / EDIT POND LEASE MODAL */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingLease ? 'Edit Pond Lease' : 'Add Pond Lease'}
        description="Configure pond lease period and total amount to calculate daily and crop lease cost allocation."
        size="md"
      >
        {/* Two-Tab Navigation Header */}
        {!editingLease && (
          <div className="flex items-center gap-1.5 p-1 bg-background rounded-xl border border-border mb-4">
            <button
              type="button"
              onClick={() => setActiveTab('siteLease')}
              className={`flex-1 py-2 px-3 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'siteLease'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-text-secondary hover:text-text-primary hover:bg-white/50'
              }`}
            >
              Site Lease Details
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pondLease')}
              className={`flex-1 py-2 px-3 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'pondLease'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-text-secondary hover:text-text-primary hover:bg-white/50'
              }`}
            >
              Add Pond Lease
            </button>
          </div>
        )}

        {/* TAB 1: SITE LEASE DETAILS */}
        {activeTab === 'siteLease' && !editingLease ? (
          <div className="space-y-4 pt-1">
            {siteFormError && (
              <div className="p-3 rounded-lg bg-red-50 text-red-700 text-xs font-medium border border-red-200">
                {siteFormError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                Select Site *
              </label>
              <select
                className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                value={siteFormData.siteId}
                onChange={(e) => handleSiteChange(e.target.value)}
                required
              >
                <option value="">Choose registered site...</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.siteName || site.name} {site.location ? `(${site.location})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                  No. of Acres *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  placeholder="e.g. 20"
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={siteFormData.acres}
                  onChange={(e) => handleAcresChange(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                  Amount Per Acre (₹) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  placeholder="e.g. 100000"
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={siteFormData.amountPerAcre}
                  onChange={(e) => handleAmountPerAcreChange(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                  Lease Start Date *
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={siteFormData.leaseStartDate}
                  onChange={(e) => setSiteFormData({ ...siteFormData, leaseStartDate: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                  Lease End Date *
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={siteFormData.leaseEndDate}
                  onChange={(e) => setSiteFormData({ ...siteFormData, leaseEndDate: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                Remarks / Notes (Optional)
              </label>
              <textarea
                rows="2"
                placeholder="Add optional notes or remarks..."
                className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                value={siteFormData.remarks}
                onChange={(e) => setSiteFormData({ ...siteFormData, remarks: e.target.value })}
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsFormOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleContinueToPondLease}
              >
                Save and Next
              </Button>
            </div>
          </div>
        ) : (
          /* TAB 2: EXACT EXISTING SECOND TAB */
          <form onSubmit={handleSave} className="space-y-4 pt-1">
            {formError && (
              <div className="p-3 rounded-lg bg-red-50 text-red-700 text-xs font-medium border border-red-200">
                {formError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                Select Tank / Pond *
              </label>
              <select
                className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                value={formData.tankId}
                onChange={(e) => handleTankChange(e.target.value)}
                required
              >
                {(() => {
                  const siteTanks = siteFormData.siteId
                    ? tanks.filter((t) => String(t.siteId || t.site?.id) === String(siteFormData.siteId))
                    : tanks;
                  if (siteTanks.length === 0) {
                    return <option value="">No tanks available for selected site</option>;
                  }
                  return siteTanks.map((tank) => (
                    <option key={tank.id} value={tank.id}>
                      {tank.name || tank.tankName} {tank.site?.siteName ? `(${tank.site.siteName})` : ''}
                    </option>
                  ));
                })()}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                Total Lease Amount (₹) *
              </label>
              <input
                type="number"
                min="1"
                step="any"
                placeholder="e.g. 365000"
                className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                value={formData.totalLeaseAmount}
                onChange={(e) => setFormData({ ...formData, totalLeaseAmount: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                  Lease Start Date *
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={formData.leaseStartDate}
                  onChange={(e) => setFormData({ ...formData, leaseStartDate: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                  Lease End Date *
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={formData.leaseEndDate}
                  onChange={(e) => setFormData({ ...formData, leaseEndDate: e.target.value })}
                  required
                />
              </div>
            </div>

            {/* Live Calculated Duration & Daily Cost Preview */}
            <div className="p-3.5 bg-gray-50 rounded-xl border border-border/80 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-text-secondary font-medium block">Total Duration:</span>
                <span className="text-sm font-bold text-text-primary">{formCalculations.totalDays} Days</span>
              </div>
              <div>
                <span className="text-text-secondary font-medium block">Calculated Daily Cost:</span>
                <span className="text-sm font-bold text-teal-700">₹{Math.round(formCalculations.dailyCost).toLocaleString()} / day</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-primary uppercase tracking-wider mb-1.5">
                Remarks / Notes (Optional)
              </label>
              <textarea
                rows="2"
                placeholder="Add optional notes or remarks..."
                className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border">
              {!editingLease ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('siteLease')}
                >
                  ← Back to Site Lease
                </Button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isSubmitting}
                  disabled={isSubmitting}
                >
                  {editingLease ? (isSubmitting ? 'Updating...' : 'Update Lease Record') : (isSubmitting ? 'Saving...' : 'Save Pond Lease')}
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* 6. DELETE CONFIRMATION DIALOG (Step 1) */}
      <ConfirmationDialog
        isOpen={isDeleteOpen}
        onClose={() => {
          setIsDeleteOpen(false);
          setDeletingLease(null);
        }}
        onConfirm={handleAcceptDeleteStep1}
        title="Delete Pond Lease"
        message={
          deletingLease
            ? `Are you sure you want to delete the lease record for "${deletingLease.tank?.tankName || 'this tank'}"? This action cannot be undone.`
            : 'Are you sure you want to delete this lease record?'
        }
        confirmText="Delete Lease"
        cancelText="Cancel"
        type="danger"
      />

      {/* 7. PASSWORD CONFIRMATION MODAL (Step 2) */}
      <PasswordConfirmationModal
        isOpen={isPasswordOpen}
        onClose={() => {
          setIsPasswordOpen(false);
          setDeletingLease(null);
        }}
        onConfirm={handleFinalDeleteWithPassword}
      />
    </div>
  );
}
