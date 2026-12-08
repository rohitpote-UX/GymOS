// Test data made through the API, so each journey owns its member and runs on its own.
import { expect, type APIRequestContext } from '@playwright/test';
import { api, apiLogin, day, USERS } from './helpers';

let seq = 0;
/** A phone number no other journey uses. */
export const uniquePhone = () => `97${String(Date.now()).slice(-6)}${String(seq++ % 100).padStart(2, '0')}`;

export interface NewMember {
  id: number;
  name: string;
  first: string;
  phone: string;
}

/**
 * Adds one member through the register import (the same path an owner uses), with a plan
 * running from `startOffset` to `endOffset` days from today.
 */
export async function makeMember(
  request: APIRequestContext,
  opts: { first: string; startOffset: number; endOffset: number; paid?: number; due?: number; plan?: string },
): Promise<NewMember> {
  const { token } = await apiLogin(request, USERS.owner);
  const phone = uniquePhone();
  const name = `${opts.first} Test${phone.slice(-4)}`;
  const res = await api(request, token).post('/member-imports', {
    rows: [
      {
        name,
        phone,
        plan: opts.plan ?? 'Monthly Standard',
        start: day(opts.startOffset),
        end: day(opts.endOffset),
        paid: String(opts.paid ?? 2800),
        due: String(opts.due ?? 0),
      },
    ],
    plan_map: {},
  });
  expect(res.status(), await res.text()).toBe(201);
  const found = await (await api(request, token).get(`/members?search=${phone}`)).json();
  const id = found.data?.[0]?.id;
  expect(id, `member ${phone} after import`).toBeTruthy();
  return { id, name, first: opts.first, phone };
}

/** The demo gym ships without a UPI ID; the UPI journey needs one. */
export async function ensureUpi(request: APIRequestContext) {
  const { token } = await apiLogin(request, USERS.owner);
  const res = await api(request, token).put('/settings', { settings: { upi_id: 'ironcore@okaxis', upi_payee_name: 'IronCore Fitness' } });
  expect(res.ok()).toBeTruthy();
}
