import { create } from 'zustand';

import * as groupService from '../services/groupService';
import * as expenseService from '../services/expenseService';
import * as userService from '../services/userService';
import { uploadImage } from '../utils/imageUpload';

const isLocalImageUri = (uri) => {
  if (typeof uri !== 'string' || uri.length === 0) return false;
  return !uri.startsWith('http://') && !uri.startsWith('https://');
};

const buildGroupWithSummary = (group, balances = []) => {
  let groupOwe = 0;
  let groupOwed = 0;
  let netBalance = 0;

  balances.forEach((balance) => {
    if (balance.direction === 'you_owe') {
      groupOwe += balance.amount;
      netBalance -= balance.amount;
      return;
    }

    if (balance.direction === 'they_owe') {
      groupOwed += balance.amount;
      netBalance += balance.amount;
    }
  });

  return {
    ...group,
    userNetBalance: netBalance,
    userTotalOwe: groupOwe,
    userTotalOwed: groupOwed,
  };
};

const useGroupStore = create((set, get) => ({
  // State
  groups: [],           // User's groups list (for HomeDashboard)
  activeGroup: null,    // Currently viewed group detail
  expenses: [],         // Expenses for active group
  balances: [],         // Net balances for active group (NEVER cached — section 16)
  activeExpense: null,  // Currently viewed expense detail

  // Actions

  /** Fetch user's groups list (on app open + pull to refresh + focus) */
  fetchGroups: async () => {
    try {
      const result = await userService.getMe();
      const user = result.data.user;
      if (!user?.groups?.length) {
        set({ groups: [] });
        return;
      }
      
      // Fetch each group's details and balances concurrently
      const groupPromises = user.groups.map(async (gId) => {
        try {
          const [detailRes, balanceRes] = await Promise.all([
            groupService.getGroupDetails(gId),
            groupService.getGroupBalances(gId).catch(() => null),
          ]);

          const group = detailRes.data.group;
          const balances = balanceRes ? balanceRes.data.balances : [];

          return buildGroupWithSummary(group, balances);
        } catch {
          return null;
        }
      });
      
      const results = await Promise.all(groupPromises);
      const groups = results.filter(Boolean);
      set({ groups });
    } catch {
      // Silently fail — HomeDashboard will show empty state
    }
  },

  /** Fetch a single group's details (on entering a group) */
  fetchGroupDetail: async (groupId) => {
    const result = await groupService.getGroupDetails(groupId);
    set({ activeGroup: result.data.group });
    return result.data.group;
  },

  /** Fetch a single expense detail */
  fetchExpenseDetail: async (groupId, expenseId) => {
    const result = await expenseService.getExpenseDetail(groupId, expenseId);
    set({ activeExpense: result.data.expense });
    return result.data.expense;
  },

  /** Fetch expenses for active group */
  fetchExpenses: async (groupId) => {
    const result = await expenseService.getGroupExpenses(groupId);
    set({ expenses: result.data.expenses });
    return result.data.expenses;
  },

  /** Fetch balances for active group — always fresh, NEVER cached (section 16) */
  fetchBalances: async (groupId) => {
    const result = await groupService.getGroupBalances(groupId);
    set({ balances: result.data.balances });
    return result.data.balances;
  },

  /** Refresh balances and summary for a specific group without refetching all groups */
  refreshGroupBalances: async (groupId) => {
    const result = await groupService.getGroupBalances(groupId);
    const nextBalances = result.data.balances;

    set((state) => {
      const nextState = {};
      const sourceGroup =
        state.groups.find((group) => group._id === groupId) ||
        (state.activeGroup?._id === groupId ? state.activeGroup : null);

      if (state.activeGroup?._id === groupId) {
        nextState.balances = nextBalances;
      }

      if (sourceGroup) {
        const updatedGroup = buildGroupWithSummary(sourceGroup, nextBalances);
        const hasExistingGroup = state.groups.some((group) => group._id === groupId);

        nextState.groups = hasExistingGroup
          ? state.groups.map((group) => (group._id === groupId ? updatedGroup : group))
          : [...state.groups, updatedGroup];
      }

      return Object.keys(nextState).length > 0 ? nextState : state;
    });

    return nextBalances;
  },

  /** Insert a newly created expense into the active group without a full refetch */
  insertIncomingExpense: (groupId, expense) => {
    if (!expense?._id) return;

    set((state) => {
      if (state.activeGroup?._id !== groupId) {
        return state;
      }

      const nextExpenses = [
        expense,
        ...state.expenses.filter((item) => item._id !== expense._id),
      ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      return {
        expenses: nextExpenses,
        activeExpense:
          state.activeExpense?._id === expense._id ? expense : state.activeExpense,
      };
    });
  },

  /** Create a group */
  createGroup: async ({ name }) => {
    const result = await groupService.createGroup({ name });
    const newGroup = result.data.group;
    set((state) => ({ groups: [...state.groups, newGroup] }));
    return newGroup;
  },

  /** Join a group */
  joinGroup: async ({ code }) => {
    const result = await groupService.joinGroup({ code });
    const joinedGroup = result.data.group;
    set((state) => ({ groups: [...state.groups, joinedGroup] }));
    return joinedGroup;
  },

  /** Rename a group (admin only) */
  renameGroup: async (groupId, { name }) => {
    const result = await groupService.renameGroup(groupId, { name });
    const updatedGroup = result.data.group;

    set((state) => ({
      activeGroup:
        state.activeGroup?._id === groupId ? updatedGroup : state.activeGroup,
      groups: state.groups.map((group) =>
        group._id === groupId
          ? {
              ...group,
              ...updatedGroup,
              userNetBalance: group.userNetBalance,
              userTotalOwe: group.userTotalOwe,
              userTotalOwed: group.userTotalOwed,
            }
          : group
      ),
    }));

    return updatedGroup;
  },

  /** Submit an expense (then refetch expenses + balances) */
  submitExpense: async (groupId, expenseData) => {
    const preparedExpenseData = { ...expenseData };

    if (isLocalImageUri(preparedExpenseData.proofImage)) {
      preparedExpenseData.proofImage = await uploadImage(
        preparedExpenseData.proofImage,
        'expenses',
      );
    }

    const result = await expenseService.submitExpense(groupId, preparedExpenseData);
    const createdExpense = result.data.expense;

    if (createdExpense) {
      get().insertIncomingExpense(groupId, createdExpense);
    }

    await get().refreshGroupBalances(groupId);
    return createdExpense;
  },

  /** Remove a member (admin only) */
  removeMember: async (groupId, userId) => {
    await groupService.removeMember(groupId, userId);
    // Refetch group detail
    await get().fetchGroupDetail(groupId);
  },

  /** Delete a group (admin only) */
  deleteGroup: async (groupId) => {
    await groupService.deleteGroup(groupId);
    set((state) => ({
      groups: state.groups.filter((g) => g._id !== groupId),
      activeGroup: null,
      expenses: [],
      balances: [],
    }));
  },

  /** Clear active group state when leaving a group screen */
  clearActiveGroup: () => {
    set({ activeGroup: null, expenses: [], balances: [], activeExpense: null });
  },
}));

export default useGroupStore;
