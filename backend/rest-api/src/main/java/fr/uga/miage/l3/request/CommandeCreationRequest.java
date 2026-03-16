package fr.uga.miage.l3.request;

import java.time.LocalDateTime;

public record CommandeCreationRequest(
        String reference,
        Double montant,

        LocalDateTime dateCommande,

        Long clientId


) {
}
