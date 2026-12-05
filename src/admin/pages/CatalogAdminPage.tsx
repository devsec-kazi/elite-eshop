import React from 'react';
import { Link } from 'react-router-dom';
import { Boxes, Handshake, Package, ArrowRight } from 'lucide-react';

const cards = [
  {
    to: '/admin/products/list',
    title: 'Manage products',
    description: 'Edit product details, pricing, images, stock and visibility. Delete or duplicate existing products.',
    icon: Package,
  },
  {
    to: '/admin/partners',
    title: 'Trusted partners',
    description: 'Add, edit or remove partner names, logos and website links shown on the homepage.',
    icon: Handshake,
  },
  {
    to: '/admin/categories',
    title: 'Shop categories & universities',
    description: 'Manage product categories, homepage tiles and university records.',
    icon: Boxes,
  },
];

export const CatalogAdminPage: React.FC = () => (
  <div className="space-y-6">
    <header>
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#7b1e2b]">Storefront content</p>
      <h1 className="mt-1 font-serif text-2xl font-semibold text-[#54131e] sm:text-3xl">Catalog & content</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">Manage everything customers see in the shop, including products already in your catalog and the homepage partner section.</p>
    </header>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {cards.map(({ to, title, description, icon: Icon }) => (
        <Link key={to} to={to} className="group rounded-2xl border border-[#eadde0] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#a85a66] hover:shadow-md">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f8ecee] text-[#7b1e2b]"><Icon className="h-5 w-5" /></span>
          <h2 className="mt-4 flex items-center justify-between font-semibold text-[#54131e]">{title}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
        </Link>
      ))}
    </div>
  </div>
);

export default CatalogAdminPage;
