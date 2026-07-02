import api from './api';

export const createGroup = async ({ name }) => {
  const { data } = await api.post('/group/create', { name });
  return data;
};

export const joinGroup = async ({ code }) => {
  const { data } = await api.post('/group/join', { code });
  return data;
};

export const getGroupDetails = async (groupId) => {
  const { data } = await api.get(`/group/${groupId}`);
  return data;
};

export const renameGroup = async (groupId, { name }) => {
  const { data } = await api.put(`/group/${groupId}`, { name });
  return data;
};

export const getGroupBalances = async (groupId) => {
  const { data } = await api.get(`/group/${groupId}/balances`);
  return data;
};

export const removeMember = async (groupId, userId) => {
  const { data } = await api.delete(`/group/${groupId}/member/${userId}`);
  return data;
};

export const deleteGroup = async (groupId) => {
  const { data } = await api.delete(`/group/${groupId}`);
  return data;
};
