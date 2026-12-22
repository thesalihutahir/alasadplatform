"use client";

import { editPage } from '@/components/admin/editor';
import FundForm from '@/components/admin/forms/FundForm';

export default editPage(FundForm, 'donation_funds', '/admin/donations');
