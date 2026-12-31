import { db } from "./firebase.js";
import {
    collection,
    doc,
    getDocs,
    addDoc,
    deleteDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

let ksiazki = [];
let wszystkieRezerwacje = []; 
let mojeIdRezerwacji = [];    
let wybranaKategoria = "Wszystkie";
let idWybranejKsiazki = null;

const listaKsiazek = document.getElementById("lista-ksiazek");
const szukajInput = document.getElementById("szukaj-input");
const tylkoDostepne = document.getElementById("tylko-dostepne");
const brakWynikow = document.getElementById("brak-wynikow");
const przyciskiKategorii = document.querySelectorAll(".filtr");

const przyciskMojeRezerwacje = document.getElementById("przycisk-moje-rezerwacje");
const licznikRezerwacji = document.getElementById("licznik-rezerwacji");

const okienkoRezerwacji = document.getElementById("okienko-rezerwacji");
const okienkoTytulKsiazki = document.getElementById("okienko-tytul-ksiazki");
const formularzRezerwacji = document.getElementById("formularz-rezerwacji");
const bladRezerwacji = document.getElementById("blad-rezerwacji");

const okienkoMojeRezerwacje = document.getElementById("okienko-moje-rezerwacje");
const listaMoichRezerwacji = document.getElementById("lista-moich-rezerwacji");
const brakRezerwacji = document.getElementById("brak-rezerwacji");

async function pobierzRezerwacjeZBazy() {
    const snapshot = await getDocs(collection(db, "rezerwacje"));
    wszystkieRezerwacje = [];
    snapshot.forEach(function (dokument) {
        const dane = dokument.data();
        dane.idDokumentu = dokument.id;
        wszystkieRezerwacje.push(dane);
    });
}

async function wczytajDane() {
    const odpowiedz = await fetch("ksiazki.json");
    ksiazki = await odpowiedz.json();

    const zapisaneId = localStorage.getItem("czytelnia_moje_id");
    if (zapisaneId) {
        mojeIdRezerwacji = JSON.parse(zapisaneId);
    }

    await pobierzRezerwacjeZBazy();

    wyswietlKsiazki();
    aktualizujLicznik();
}


function policzWolne(ksiazka) {
    const ileWBazie = wszystkieRezerwacje.filter(function (rezerwacja) {
        return rezerwacja.idKsiazki === ksiazka.id;
    }).length;

    return ksiazka.wszystkieSztuki - ileWBazie;
}

function pobierzMojeRezerwacje() {
    return wszystkieRezerwacje.filter(function (rezerwacja) {
        return mojeIdRezerwacji.includes(rezerwacja.idDokumentu);
    });
}

function wyswietlKsiazki() {
    const szukanyTekst = szukajInput.value.toLowerCase();
    const czyTylkoDostepne = tylkoDostepne.checked;

    const przefiltrowane = ksiazki.filter(function (ksiazka) {
        const wolne = policzWolne(ksiazka); 

        const pasujeKategoria =
            wybranaKategoria === "Wszystkie" || ksiazka.kategoria === wybranaKategoria;

        const pasujeTekst =
            ksiazka.tytul.toLowerCase().includes(szukanyTekst) ||
            ksiazka.autor.toLowerCase().includes(szukanyTekst);

        const pasujeDostepnosc = !czyTylkoDostepne || wolne > 0;

        return pasujeKategoria && pasujeTekst && pasujeDostepnosc;
    });

    listaKsiazek.innerHTML = "";

    if (przefiltrowane.length === 0) {
        brakWynikow.classList.remove("ukryty");
        return;
    } else {
        brakWynikow.classList.add("ukryty");
    }

    przefiltrowane.forEach(function (ksiazka) {
        const wolne = policzWolne(ksiazka);
        const jestDostepna = wolne > 0;

        const kartaHTML = `
            <div class="karta">
                <div class="karta-okladka">
                    <img src="${ksiazka.okladka}" alt="Okładka: ${ksiazka.tytul}">
                </div>
                <div class="karta-tresc">
                    <h2 class="karta-tytul">${ksiazka.tytul}</h2>
                    <p class="karta-autor">${ksiazka.autor}</p>
                    <p class="karta-kategoria">${ksiazka.kategoria}</p>
                    <span class="status ${jestDostepna ? "dostepna" : "zajeta"}">
                        ${jestDostepna ? "Dostępna (" + wolne + " szt.)" : "Zarezerwowana"}
                    </span>
                    <button type="button" class="przycisk-akcji"
                        ${jestDostepna ? "" : "disabled"}
                        onclick="otworzOkienkoRezerwacji(${ksiazka.id})">
                        ${jestDostepna ? "Zarezerwuj" : "Brak wolnych sztuk"}
                    </button>
                </div>
            </div>
        `;

        listaKsiazek.innerHTML += kartaHTML;
    });
}

function otworzOkienkoRezerwacji(idKsiazki) {
    const ksiazka = ksiazki.find(function (k) {
        return k.id === idKsiazki;
    });

    if (!ksiazka) return;

    idWybranejKsiazki = idKsiazki;
    okienkoTytulKsiazki.textContent = ksiazka.tytul + " - " + ksiazka.autor;
    formularzRezerwacji.reset();
    bladRezerwacji.classList.add("ukryty");
    okienkoRezerwacji.classList.remove("ukryty");
}


formularzRezerwacji.addEventListener("submit", async function (event) {
    event.preventDefault();

    const imie = document.getElementById("imie").value.trim();
    const email = document.getElementById("email").value.trim();
    const dataOdbioru = document.getElementById("data-odbioru").value;

    const dzisiaj = new Date();
    dzisiaj.setHours(0, 0, 0, 0);
    const wybranaData = new Date(dataOdbioru);

    if (wybranaData < dzisiaj) {
        pokazBlad("Data odbioru nie może być z przeszłości.");
        return;
    }

    const ksiazka = ksiazki.find(function (k) {
        return k.id === idWybranejKsiazki;
    });
    
    await pobierzRezerwacjeZBazy();
    
    if (policzWolne(ksiazka) <= 0) {
        pokazBlad("Błąd - ktoś właśnie zarezerwował ostatnią sztukę.");
        wyswietlKsiazki();
        return;
    }

    const nowaRezerwacja = {
        idKsiazki: ksiazka.id,
        tytul: ksiazka.tytul,
        imie: imie,
        email: email,
        dataOdbioru: dataOdbioru
    };

  
    const dodanyDokument = await addDoc(collection(db, "rezerwacje"), nowaRezerwacja);
    nowaRezerwacja.idDokumentu = dodanyDokument.id;
    wszystkieRezerwacje.push(nowaRezerwacja);

    mojeIdRezerwacji.push(dodanyDokument.id);
    localStorage.setItem("czytelnia_moje_id", JSON.stringify(mojeIdRezerwacji));

    wyswietlKsiazki();
    aktualizujLicznik();
    okienkoRezerwacji.classList.add("ukryty");
});

function pokazBlad(tekst) {
    bladRezerwacji.textContent = tekst;
    bladRezerwacji.classList.remove("ukryty");
}

function aktualizujLicznik() {
    licznikRezerwacji.textContent = pobierzMojeRezerwacje().length;
}

function wyswietlMojeRezerwacje() {
    const mojeRezerwacje = pobierzMojeRezerwacje();
    listaMoichRezerwacji.innerHTML = "";

    if (mojeRezerwacje.length === 0) {
        brakRezerwacji.classList.remove("ukryty");
        return;
    }

    brakRezerwacji.classList.add("ukryty");

    mojeRezerwacje.forEach(function (rezerwacja) {
        listaMoichRezerwacji.innerHTML += `
            <div class="pozycja-rezerwacji">
                <div>
                    <b>${rezerwacja.tytul}</b><br>
                    <span class="rezerwacja-info">
                        Data odbioru: ${rezerwacja.dataOdbioru}<br>
                        Odbiorca: ${rezerwacja.imie}
                    </span>
                </div>
                <button type="button" class="przycisk-anuluj" onclick="anulujRezerwacje('${rezerwacja.idDokumentu}')">
                    Anuluj rezerwacje
                </button>
            </div>
        `;
    });
}


async function anulujRezerwacje(idDokumentu) {
    await deleteDoc(doc(db, "rezerwacje", idDokumentu));

    wszystkieRezerwacje = wszystkieRezerwacje.filter(function (rezerwacja) {
        return rezerwacja.idDokumentu !== idDokumentu;
    });

    mojeIdRezerwacji = mojeIdRezerwacji.filter(function (id) {
        return id !== idDokumentu;
    });

    localStorage.setItem("czytelnia_moje_id", JSON.stringify(mojeIdRezerwacji));

    wyswietlKsiazki();
    aktualizujLicznik();
    wyswietlMojeRezerwacje();
}

szukajInput.addEventListener("input", wyswietlKsiazki);
tylkoDostepne.addEventListener("change", wyswietlKsiazki);

przyciskiKategorii.forEach(function (przycisk) {
    przycisk.addEventListener("click", function () {
        przyciskiKategorii.forEach(function (p) {
            p.classList.remove("aktywny");
        });

        przycisk.classList.add("aktywny");
        wybranaKategoria = przycisk.dataset.kategoria;
        wyswietlKsiazki();
    });
});

przyciskMojeRezerwacje.addEventListener("click", function () {
    wyswietlMojeRezerwacje();
    okienkoMojeRezerwacje.classList.remove("ukryty");
});

document.querySelectorAll("[data-zamknij]").forEach(function (przycisk) {
    przycisk.addEventListener("click", function () {
        okienkoRezerwacji.classList.add("ukryty");
        okienkoMojeRezerwacje.classList.add("ukryty");
    });
});


window.otworzOkienkoRezerwacji = otworzOkienkoRezerwacji;
window.anulujRezerwacje = anulujRezerwacje;

wczytajDane();
