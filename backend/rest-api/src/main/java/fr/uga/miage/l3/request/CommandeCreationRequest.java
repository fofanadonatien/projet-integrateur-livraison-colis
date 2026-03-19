package fr.uga.miage.l3.request;

import java.time.LocalDateTime;
import java.util.Set;

public record CommandeCreationRequest(
        String reference,
        Double montant,

        LocalDateTime dateCommande,

        Long clientId,

        Set<Long> produitIds


) {
}
