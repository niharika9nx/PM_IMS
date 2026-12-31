import { useCallback, useEffect, useState } from 'react';
import { INITIAL_STATE } from '../data/seedData';
import {
  AdminPage,
  Branch,
  BranchPage,
  IMSState,
  InventoryItem,
  OrganizationSettings,
  PaymentMethod,
  Region,
  Role,
  StaffMember,
  StockHealth,
  UserProfile,
} from '../types/ims';

const STORAGE_KEY = 'vanguard_ims_state_v1';

function getCurrentTimeLabel(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function loadState(): IMSState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<IMSState>;
    if (!parsed || !Array.isArray(parsed.branches) || parsed.branches.length === 0) {
      return INITIAL_STATE;
    }
    return {
      ...INITIAL_STATE,
      ...parsed,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function useIMSStore() {
  const [state, setState] = useState<IMSState>(loadState);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore quota errors
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state]);

  const setRole = useCallback((role: Role) => {
    setState((prev) => ({
      ...prev,
      role,
    }));
  }, []);

  const setAdminPage = useCallback((adminPage: AdminPage) => {
    setState((prev) => ({ ...prev, adminPage }));
  }, []);

  const setBranchPage = useCallback((branchPage: BranchPage) => {
    setState((prev) => ({ ...prev, branchPage }));
  }, []);

  const setActiveBranch = useCallback((branchCode: string) => {
    setState((prev) => ({
      ...prev,
      activeBranchCode: branchCode,
    }));
  }, []);

  const addBranch = useCallback(
    (payload: { name: string; code: string; region: Region; manager: string; address?: string; phone?: string }) => {
      const cleanCode = payload.code.trim().toUpperCase();
      const shortCity = payload.name.trim().split(' ')[0] || payload.name.trim();
      const newBranch: Branch = {
        code: cleanCode,
        name: payload.name.trim(),
        shortCity,
        region: payload.region,
        manager: payload.manager.trim(),
        managerInitials: getInitials(payload.manager),
        monthlySales: 0,
        monthlyTarget: 120000,
        todaySales: 0,
        todayTxCount: 0,
        staffCount: 1,
        stockUnits: 0,
        activeSkus: 0,
        lowStockCount: 0,
        health: 'Optimal',
        address: payload.address?.trim() || `${shortCity} Commercial District`,
        phone: payload.phone?.trim() || '+1 (555) 019-0000',
        shiftOpenSince: '08:00',
      };

      setState((prev) => ({
        ...prev,
        branches: [newBranch, ...prev.branches],
        staff: [
          {
            id: `STF-${Date.now().toString().slice(-4)}`,
            name: newBranch.manager,
            initials: newBranch.managerInitials,
            email: `${newBranch.manager.toLowerCase().replace(/\s+/g, '.')}@vanguardims.com`,
            role: 'Branch Manager',
            branchCode: newBranch.code,
            branchName: newBranch.name,
            status: 'Active',
            shift: 'Opening',
            phone: newBranch.phone,
          },
          ...prev.staff,
        ],
        activities: [
          {
            id: `ACT-${Date.now()}`,
            type: 'branch',
            message: `New branch ${newBranch.name} assigned to ${newBranch.manager}`,
            timestamp: getCurrentTimeLabel(),
            sourceCode: newBranch.code,
          },
          ...prev.activities,
        ],
      }));
    },
    []
  );

  const updateBranchHealth = useCallback((branchCode: string, health: StockHealth) => {
    setState((prev) => ({
      ...prev,
      branches: prev.branches.map((b) => (b.code === branchCode ? { ...b, health } : b)),
    }));
  }, []);

  const recordSale = useCallback(
    (payload: {
      branchCode: string;
      cashier: string;
      items: number;
      amount: number;
      payment: PaymentMethod;
      notes?: string;
    }) => {
      const time = getCurrentTimeLabel();
      setState((prev) => {
        const numericIds = prev.transactions
          .map((t) => Number(t.id.replace(/\D/g, '')))
          .filter((n) => !Number.isNaN(n));
        const nextNum = (numericIds.length ? Math.max(...numericIds) : 40982) + 1;
        const newTxId = `INV-${nextNum}`;

        const newTx = {
          id: newTxId,
          branchCode: payload.branchCode,
          date: 'Dec 30, 2026',
          time,
          cashier: payload.cashier.trim(),
          items: payload.items,
          payment: payload.payment,
          amount: payload.amount,
          status: 'Completed' as const,
          notes: payload.notes,
        };

        const branches = prev.branches.map((b) =>
          b.code === payload.branchCode
            ? {
                ...b,
                todaySales: b.todaySales + payload.amount,
                monthlySales: b.monthlySales + payload.amount,
                todayTxCount: b.todayTxCount + 1,
              }
            : b
        );

        return {
          ...prev,
          transactions: [newTx, ...prev.transactions],
          branches,
          totalOrdersBaseline: prev.totalOrdersBaseline + 1,
          branchOrdersBaseline:
            payload.branchCode === 'BR-004' ? prev.branchOrdersBaseline + 1 : prev.branchOrdersBaseline,
          activities: [
            {
              id: `ACT-${Date.now()}`,
              type: 'sale',
              message: `Sale ${newTxId} ($${payload.amount.toFixed(2)}) recorded by ${payload.cashier}`,
              timestamp: time,
              sourceCode: payload.branchCode,
            },
            ...prev.activities,
          ],
        };
      });
    },
    []
  );

  const toggleTransactionRefund = useCallback((txId: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId
          ? { ...t, status: t.status === 'Completed' ? 'Refunded' : 'Completed' }
          : t
      ),
    }));
  }, []);

  const restockItem = useCallback((itemId: string, addQty = 25) => {
    const time = getCurrentTimeLabel();
    setState((prev) => {
      const target = prev.inventory.find((i) => i.id === itemId);
      if (!target) return prev;
      const wasLow = target.qty < target.minQty;
      const newQty = target.qty + addQty;
      const isNowLow = newQty < target.minQty;

      const inventory = prev.inventory.map((i) =>
        i.id === itemId ? { ...i, qty: newQty, lastRestocked: 'Dec 30, 2026' } : i
      );

      const branches = prev.branches.map((b) => {
        if (b.code !== target.branchCode) return b;
        const deltaLow = wasLow && !isNowLow ? -1 : 0;
        const nextLow = Math.max(0, b.lowStockCount + deltaLow);
        return {
          ...b,
          stockUnits: b.stockUnits + addQty,
          lowStockCount: nextLow,
          health: nextLow === 0 ? 'Optimal' : b.health === 'Critical' && nextLow < 3 ? 'Low Stock' : b.health,
        };
      });

      return {
        ...prev,
        inventory,
        branches,
        activities: [
          {
            id: `ACT-${Date.now()}`,
            type: 'transfer',
            message: `Restocked +${addQty} units of ${target.name} (${target.sku})`,
            timestamp: time,
            sourceCode: target.branchCode,
          },
          ...prev.activities,
        ],
      };
    });
  }, []);

  const adjustInventoryQty = useCallback((itemId: string, delta: number) => {
    setState((prev) => {
      const target = prev.inventory.find((i) => i.id === itemId);
      if (!target) return prev;
      const newQty = Math.max(0, target.qty + delta);
      const actualDelta = newQty - target.qty;
      if (actualDelta === 0) return prev;

      const wasLow = target.qty < target.minQty;
      const isNowLow = newQty < target.minQty;
      const deltaLow = wasLow === isNowLow ? 0 : isNowLow ? 1 : -1;

      return {
        ...prev,
        inventory: prev.inventory.map((i) => (i.id === itemId ? { ...i, qty: newQty } : i)),
        branches: prev.branches.map((b) => {
          if (b.code !== target.branchCode) return b;
          const nextLow = Math.max(0, b.lowStockCount + deltaLow);
          return {
            ...b,
            stockUnits: Math.max(0, b.stockUnits + actualDelta),
            lowStockCount: nextLow,
            health: nextLow === 0 ? 'Optimal' : nextLow >= 4 ? 'Critical' : 'Low Stock',
          };
        }),
      };
    });
  }, []);

  const addInventoryItem = useCallback(
    (payload: {
      sku: string;
      name: string;
      category: InventoryItem['category'];
      branchCode: string;
      qty: number;
      minQty: number;
      unitPrice: number;
    }) => {
      const newItem: InventoryItem = {
        id: `INV-ITEM-${Date.now()}`,
        sku: payload.sku.trim().toUpperCase(),
        name: payload.name.trim(),
        category: payload.category,
        branchCode: payload.branchCode,
        qty: payload.qty,
        minQty: payload.minQty,
        unitPrice: payload.unitPrice,
        lastRestocked: 'Dec 30, 2026',
      };

      setState((prev) => ({
        ...prev,
        inventory: [newItem, ...prev.inventory],
        branches: prev.branches.map((b) =>
          b.code === payload.branchCode
            ? {
                ...b,
                stockUnits: b.stockUnits + payload.qty,
                activeSkus: b.activeSkus + 1,
                lowStockCount: payload.qty < payload.minQty ? b.lowStockCount + 1 : b.lowStockCount,
              }
            : b
        ),
      }));
    },
    []
  );

  const approveTransfer = useCallback((transferId: string) => {
    const time = getCurrentTimeLabel();
    setState((prev) => {
      const transfer = prev.transfers.find((t) => t.id === transferId);
      if (!transfer || transfer.status !== 'Pending') return prev;
      return {
        ...prev,
        transfers: prev.transfers.map((t) =>
          t.id === transferId ? { ...t, status: 'Approved' } : t
        ),
        activities: [
          {
            id: `ACT-${Date.now()}`,
            type: 'transfer',
            message: `Stock transfer #${transfer.id} approved for ${transfer.toBranchCode}`,
            timestamp: time,
            sourceCode: transfer.toBranchCode,
          },
          ...prev.activities,
        ],
      };
    });
  }, []);

  const createTransfer = useCallback(
    (payload: { sku: string; itemName: string; fromBranchCode: string; toBranchCode: string; qty: number }) => {
      const time = getCurrentTimeLabel();
      const newTransfer = {
        id: `TR-${885 + Math.floor(Math.random() * 100)}`,
        sku: payload.sku,
        itemName: payload.itemName,
        fromBranchCode: payload.fromBranchCode,
        toBranchCode: payload.toBranchCode,
        qty: payload.qty,
        status: 'Pending' as const,
        requestedAt: `${time} · Dec 30`,
        requestedBy: 'Marcus Vance',
      };
      setState((prev) => ({
        ...prev,
        transfers: [newTransfer, ...prev.transfers],
        activities: [
          {
            id: `ACT-${Date.now()}`,
            type: 'transfer',
            message: `Transfer #${newTransfer.id} requested (${payload.qty}× ${payload.sku})`,
            timestamp: time,
            sourceCode: payload.toBranchCode,
          },
          ...prev.activities,
        ],
      }));
    },
    []
  );

  const addStaffMember = useCallback(
    (payload: {
      name: string;
      email: string;
      role: StaffMember['role'];
      branchCode: string;
      shift: string;
      phone: string;
    }) => {
      setState((prev) => {
        const branch = prev.branches.find((b) => b.code === payload.branchCode);
        const newMember: StaffMember = {
          id: `STF-${Date.now().toString().slice(-4)}`,
          name: payload.name.trim(),
          initials: getInitials(payload.name),
          email: payload.email.trim(),
          role: payload.role,
          branchCode: payload.branchCode,
          branchName: branch?.name || payload.branchCode,
          status: 'Active',
          shift: payload.shift,
          phone: payload.phone.trim(),
        };
        return {
          ...prev,
          staff: [newMember, ...prev.staff],
          branches: prev.branches.map((b) =>
            b.code === payload.branchCode ? { ...b, staffCount: b.staffCount + 1 } : b
          ),
          activities: [
            {
              id: `ACT-${Date.now()}`,
              type: 'staff',
              message: `${newMember.name} added as ${newMember.role} at ${newMember.branchName}`,
              timestamp: getCurrentTimeLabel(),
              sourceCode: newMember.branchCode,
            },
            ...prev.activities,
          ],
        };
      });
    },
    []
  );

  const updateStaffMember = useCallback((staffId: string, patch: Partial<StaffMember>) => {
    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) => (s.id === staffId ? { ...s, ...patch } : s)),
    }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<OrganizationSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const updateBranchProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      branchProfile: {
        ...prev.branchProfile,
        ...patch,
        initials: patch.name ? getInitials(patch.name) : prev.branchProfile.initials,
      },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
  }, []);

  return {
    state,
    setRole,
    setAdminPage,
    setBranchPage,
    setActiveBranch,
    addBranch,
    updateBranchHealth,
    recordSale,
    toggleTransactionRefund,
    restockItem,
    adjustInventoryQty,
    addInventoryItem,
    approveTransfer,
    createTransfer,
    addStaffMember,
    updateStaffMember,
    markNotificationRead,
    markAllNotificationsRead,
    updateSettings,
    updateBranchProfile,
    resetDemoData,
  };
}
