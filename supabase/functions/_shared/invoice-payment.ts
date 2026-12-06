// Exact integer minor-unit arithmetic. Payment confirmation still requires provider verification.
function minorUnits(value:unknown):number{
 if(typeof value!=='number'&&typeof value!=='string')throw Error('Invoice amount requires finance review');
 if(typeof value==='string'&&!/^\d+(?:\.\d{1,2})?$/.test(value))throw Error('Invoice amount requires finance review');
 const amount=Number(value),minor=Math.round(amount*100);
 if(!Number.isFinite(amount)||amount<0||!Number.isSafeInteger(minor)||(minor/100!==amount&&Math.abs(amount*100-minor)>1e-7))throw Error('Invoice amount is outside supported limits');
 return minor;
}
export function invoicePaymentMinorUnits(invoice:{student_id:string|null;status:string;amount:unknown;paid:unknown;sponsor_amount?:unknown},userId:string,requested?:unknown):number {
 if(minorUnits(invoice.sponsor_amount??0)!==0)throw Error('Contact finance to arrange the student share of a funded invoice');
 if(invoice.student_id!==userId)throw Error('Only your own student invoice can be paid here');
 if(!['pending','partial','overdue'].includes(invoice.status))throw Error('This invoice is not open for payment');
 const balance=minorUnits(invoice.amount)-minorUnits(invoice.paid??0);
 if(balance<=0)throw Error('This invoice has no outstanding balance');
 const payment=requested===undefined?balance:minorUnits(requested);
 if(payment<=0||payment>balance)throw Error('Payment must be positive and no greater than the outstanding balance');
 return payment;
}
