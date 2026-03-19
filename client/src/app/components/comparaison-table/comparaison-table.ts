import {Component, input} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {AlgoResult} from '../../services/planification.service';

@Component({
  selector: 'app-comparaison-table',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './comparaison-table.html',
  styleUrl: './comparaison-table.css',
})
export class ComparaisonTable {


  public gridResult = input<AlgoResult | null>(null);
  public greedyResult = input<AlgoResult | null>(null);

}
