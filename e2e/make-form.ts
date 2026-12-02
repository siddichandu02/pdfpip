import { PDFDocument, PDFString, PDFName, StandardFonts, rgb } from 'pdf-lib';

/** A small two-page rental form with one of each field. */
export async function makeForm() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.16, 0.14, 0.25);
  const one = doc.addPage([612, 792]);
  const two = doc.addPage([612, 792]);
  const form = doc.getForm();
  const line = { borderWidth: 1, borderColor: rgb(0.6, 0.58, 0.7), font };

  one.drawText('Rental application', { x: 56, y: 704, size: 26, font: bold, color: ink });
  const words = (text: string, x: number, y: number) =>
    one.drawText(text, { x, y, size: 11, font, color: ink });
  words('Full name', 56, 650);
  const name = form.createTextField('applicant.fullName');
  name.acroField.dict.set(PDFName.of('TU'), PDFString.of('Full name'));
  name.enableRequired();
  name.addToPage(one, { x: 56, y: 618, width: 320, height: 24, ...line });
  words('Zip code', 400, 650);
  const zip = form.createTextField('zip_code');
  zip.setMaxLength(5);
  zip.addToPage(one, { x: 400, y: 618, width: 110, height: 24, ...line });
  words('Why this flat?', 56, 590);
  const why = form.createTextField('why');
  why.enableMultiline();
  why.acroField.dict.set(PDFName.of('TU'), PDFString.of('Why this flat?'));
  why.addToPage(one, { x: 56, y: 490, width: 454, height: 90, ...line });
  const pets = form.createCheckBox('pets');
  pets.addToPage(one, { x: 56, y: 450, width: 16, height: 16, borderWidth: 1 });
  words('I have pets', 80, 454);
  const lease = form.createRadioGroup('lease');
  lease.addOptionToPage('6 months', one, { x: 56, y: 414, width: 16, height: 16, borderWidth: 1 });
  words('6 months', 80, 418);
  lease.addOptionToPage('12 months', one, {
    x: 176,
    y: 414,
    width: 16,
    height: 16,
    borderWidth: 1,
  });
  words('12 months', 200, 418);

  two.drawText('About you', { x: 56, y: 704, size: 26, font: bold, color: ink });
  const state = form.createDropdown('home_state');
  state.addOptions(['Ohio', 'Texas', 'Utah']);
  state.addToPage(two, { x: 56, y: 640, width: 200, height: 24, ...line });
  const office = form.createTextField('officeUse');
  office.setText('Ref 2041');
  office.enableReadOnly();
  office.addToPage(two, { x: 300, y: 640, width: 200, height: 24, ...line });
  return {
    name: 'rental.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save()),
  };
}
