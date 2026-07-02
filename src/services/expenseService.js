import api from './api';

export const submitExpense = async (groupId, { amount, description, proofImage, splitBetween }) => {
  const { data } = await api.post(`/group/${groupId}/expense`, {
    amount,
    description,
    proofImage,
    splitBetween,
  });
  return data;
};

export const getGroupExpenses = async (groupId) => {
  const { data } = await api.get(`/group/${groupId}/expenses`);
  return data;
};

export const getExpenseDetail = async (groupId, expenseId) => {
  const { data } = await api.get(`/group/${groupId}/expense/${expenseId}`);
  return data;
};
