import api from './api';
import { uploadImage } from '../utils/imageUpload';

const isLocalImageUri = (uri) => {
  if (typeof uri !== 'string' || uri.length === 0) return false;
  return !uri.startsWith('http://') && !uri.startsWith('https://');
};

export const submitSettlement = async (groupId, { paidTo, amount, proofImage, note }) => {
  let preparedProofImage = proofImage;

  if (isLocalImageUri(preparedProofImage)) {
    preparedProofImage = await uploadImage(preparedProofImage, 'settlements');
  }

  const { data } = await api.post(`/group/${groupId}/settlement`, {
    paidTo,
    amount,
    proofImage: preparedProofImage,
    note,
  });
  return data;
};

export const confirmSettlement = async (settlementId) => {
  const { data } = await api.put(`/settlement/${settlementId}/confirm`);
  return data;
};

export const disputeSettlement = async (settlementId) => {
  const { data } = await api.put(`/settlement/${settlementId}/dispute`);
  return data;
};
